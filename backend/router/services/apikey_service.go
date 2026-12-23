package services

import (
	"context"

	"headscale-panel/pkg/constants"
	"headscale-panel/pkg/hsapi"
	"headscale-panel/pkg/unifyerror"
)

type apiKeyService struct{}

var APIKeyService = new(apiKeyService)

// List returns all Headscale API keys (with prefixes masked by Headscale).
func (s *apiKeyService) List(ctx context.Context, actorUserID uint) ([]hsapi.ApiKey, error) {
	if err := RequirePermission(actorUserID, constants.PermSystemConfigRead); err != nil {
		return nil, err
	}
	client, err := headscaleRESTClient()
	if err != nil {
		return nil, err
	}
	queryCtx, cancel := withServiceTimeout(ctx)
	defer cancel()

	keys, listErr := client.ListAPIKeys(queryCtx)
	if listErr != nil {
		return nil, unifyerror.HeadscaleAPIError(listErr)
	}
	return keys, nil
}

// Create mints a new Headscale API key with an optional expiration duration or RFC3339 timestamp.
func (s *apiKeyService) Create(ctx context.Context, actorUserID uint, expiration string) (string, error) {
	if err := RequirePermission(actorUserID, constants.PermSystemConfigUpdate); err != nil {
		return "", err
	}
	expiry, parseErr := parseExpiration(expiration)
	if parseErr != nil {
		return "", parseErr
	}
	client, err := headscaleRESTClient()
	if err != nil {
		return "", err
	}
	queryCtx, cancel := withServiceTimeout(ctx)
	defer cancel()

	rawKey, createErr := client.CreateAPIKey(queryCtx, expiry)
	if createErr != nil {
		return "", unifyerror.HeadscaleAPIError(createErr)
	}
	return rawKey, nil
}

// Expire invalidates a Headscale API key by id or prefix.
func (s *apiKeyService) Expire(ctx context.Context, actorUserID uint, id uint64, prefix string) error {
	if err := RequirePermission(actorUserID, constants.PermSystemConfigUpdate); err != nil {
		return err
	}
	if id == 0 && prefix == "" {
		return unifyerror.WrongParam("id or prefix")
	}
	client, err := headscaleRESTClient()
	if err != nil {
		return err
	}
	queryCtx, cancel := withServiceTimeout(ctx)
	defer cancel()

	if expErr := client.ExpireAPIKey(queryCtx, id, prefix); expErr != nil {
		return unifyerror.HeadscaleAPIError(expErr)
	}
	return nil
}

// Delete removes a Headscale API key by prefix and optional id.
func (s *apiKeyService) Delete(ctx context.Context, actorUserID uint, prefix string, id uint64) error {
	if err := RequirePermission(actorUserID, constants.PermSystemConfigUpdate); err != nil {
		return err
	}
	if prefix == "" {
		return unifyerror.WrongParam("prefix")
	}
	client, err := headscaleRESTClient()
	if err != nil {
		return err
	}
	queryCtx, cancel := withServiceTimeout(ctx)
	defer cancel()

	if delErr := client.DeleteAPIKey(queryCtx, prefix, id); delErr != nil {
		return unifyerror.HeadscaleAPIError(delErr)
	}
	return nil
}
