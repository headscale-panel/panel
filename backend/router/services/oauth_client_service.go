package services

import (
	"context"

	"headscale-panel/pkg/constants"
	"headscale-panel/pkg/hsapi"
	"headscale-panel/pkg/unifyerror"
)

type oauthClientService struct{}

var OAuthClientService = new(oauthClientService)

// List returns all Headscale OAuth clients.
func (s *oauthClientService) List(ctx context.Context, actorUserID uint) ([]hsapi.OAuthClient, error) {
	if err := RequirePermission(actorUserID, constants.PermSystemConfigRead); err != nil {
		return nil, err
	}
	client, err := headscaleRESTClient()
	if err != nil {
		return nil, err
	}
	queryCtx, cancel := withServiceTimeout(ctx)
	defer cancel()

	items, listErr := client.ListOAuthClients(queryCtx)
	if listErr != nil {
		return nil, unifyerror.HeadscaleAPIError(listErr)
	}
	return items, nil
}

// Create creates a Headscale OAuth client and returns it with the one-time secret.
func (s *oauthClientService) Create(ctx context.Context, actorUserID uint, description string, scopes, tags []string) (*hsapi.CreatedOAuthClient, error) {
	if err := RequirePermission(actorUserID, constants.PermSystemConfigUpdate); err != nil {
		return nil, err
	}
	if len(scopes) == 0 {
		return nil, unifyerror.WrongParam("scopes")
	}
	client, err := headscaleRESTClient()
	if err != nil {
		return nil, err
	}
	queryCtx, cancel := withServiceTimeout(ctx)
	defer cancel()

	created, createErr := client.CreateOAuthClient(queryCtx, description, scopes, tags)
	if createErr != nil {
		return nil, unifyerror.HeadscaleAPIError(createErr)
	}
	return created, nil
}

// Delete revokes and deletes a Headscale OAuth client.
func (s *oauthClientService) Delete(ctx context.Context, actorUserID uint, id string) error {
	if err := RequirePermission(actorUserID, constants.PermSystemConfigUpdate); err != nil {
		return err
	}
	if id == "" {
		return unifyerror.WrongParam("id")
	}
	client, err := headscaleRESTClient()
	if err != nil {
		return err
	}
	queryCtx, cancel := withServiceTimeout(ctx)
	defer cancel()

	if delErr := client.DeleteOAuthClient(queryCtx, id); delErr != nil {
		return unifyerror.HeadscaleAPIError(delErr)
	}
	return nil
}
