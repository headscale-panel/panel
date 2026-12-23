package hsapi

import (
	"context"
	"net/http"
	"net/url"
	"strconv"
	"time"
)

// ListPreAuthKeys returns every pre-auth key. The API has no per-user filter, so
// callers filter locally.
func (c *Client) ListPreAuthKeys(ctx context.Context) ([]PreAuthKey, error) {
	var out ListPreAuthKeysOutputBody
	if err := c.getJSON(ctx, "listing pre-auth keys", "/api/v1/preauthkey", nil, &out); err != nil {
		return nil, err
	}
	return out.PreAuthKeys, nil
}

// CreatePreAuthKey mints a key. userID is the decimal headscale user id; pass 0
// with aclTags to create a tagged key that belongs to no user.
func (c *Client) CreatePreAuthKey(ctx context.Context, userID uint64, reusable, ephemeral bool, expiration *time.Time, aclTags []string) (*PreAuthKey, error) {
	body := CreatePreAuthKeyRequestBody{
		Reusable:   &reusable,
		Ephemeral:  &ephemeral,
		Expiration: expiration,
	}
	if userID != 0 {
		id := strconv.FormatUint(userID, 10)
		body.User = &id
	}
	// Creation differs from update: there is no existing value to clear, so an
	// empty tag list and no tag list mean the same thing. Sending `"aclTags": []`
	// here would add a field headscale has no use for.
	if len(aclTags) > 0 {
		body.AclTags = optionalList(aclTags)
	}

	raw, err := c.do(ctx, "creating pre-auth key", http.MethodPost, "/api/v1/preauthkey", nil, body)
	if err != nil {
		return nil, err
	}
	c.Invalidate()

	var out PreAuthKeyOutputBody
	if err := unmarshal(raw, "creating pre-auth key", &out); err != nil {
		return nil, err
	}
	return &out.PreAuthKey, nil
}

// ExpirePreAuthKey expires a key by id.
func (c *Client) ExpirePreAuthKey(ctx context.Context, id uint64) error {
	sid := strconv.FormatUint(id, 10)
	body := ExpirePreAuthKeyRequestBody{Id: &sid}

	if _, err := c.do(ctx, "expiring pre-auth key", http.MethodPost, "/api/v1/preauthkey/expire", nil, body); err != nil {
		return err
	}
	c.Invalidate()
	return nil
}

// DeletePreAuthKey removes a key. The id travels in the query string because
// DELETE carries no body.
func (c *Client) DeletePreAuthKey(ctx context.Context, id uint64) error {
	q := url.Values{}
	q.Set("id", strconv.FormatUint(id, 10))

	if _, err := c.do(ctx, "deleting pre-auth key", http.MethodDelete, "/api/v1/preauthkey", q, nil); err != nil {
		return err
	}
	c.Invalidate()
	return nil
}

// ListAPIKeys returns the configured API keys, with prefixes masked by the server.
func (c *Client) ListAPIKeys(ctx context.Context) ([]ApiKey, error) {
	var out ListApiKeysOutputBody
	if err := c.getJSON(ctx, "listing API keys", "/api/v1/apikey", nil, &out); err != nil {
		return nil, err
	}
	return out.ApiKeys, nil
}

// CreateAPIKey mints a new Headscale API key.
func (c *Client) CreateAPIKey(ctx context.Context, expiration *time.Time) (string, error) {
	body := CreateApiKeyRequestBody{Expiration: expiration}
	raw, err := c.do(ctx, "creating API key", http.MethodPost, "/api/v1/apikey", nil, body)
	if err != nil {
		return "", err
	}
	c.Invalidate()

	var out CreateApiKeyOutputBody
	if err := unmarshal(raw, "creating API key", &out); err != nil {
		return "", err
	}
	return out.ApiKey, nil
}

// ExpireAPIKey expires a Headscale API key by id or prefix.
func (c *Client) ExpireAPIKey(ctx context.Context, id uint64, prefix string) error {
	body := ExpireApiKeyRequestBody{}
	if id != 0 {
		sid := strconv.FormatUint(id, 10)
		body.Id = &sid
	} else if prefix != "" {
		body.Prefix = &prefix
	}
	if _, err := c.do(ctx, "expiring API key", http.MethodPost, "/api/v1/apikey/expire", nil, body); err != nil {
		return err
	}
	c.Invalidate()
	return nil
}

// DeleteAPIKey deletes a Headscale API key by prefix and optional id.
// Headscale rejects requests that provide both id and prefix, so when prefix
// is present in the path we omit the id query parameter.
func (c *Client) DeleteAPIKey(ctx context.Context, prefix string, id uint64) error {
	var q url.Values
	if prefix == "" && id != 0 {
		q = url.Values{}
		q.Set("id", strconv.FormatUint(id, 10))
	}
	path := "/api/v1/apikey/" + url.PathEscape(prefix)
	if _, err := c.do(ctx, "deleting API key", http.MethodDelete, path, q, nil); err != nil {
		return err
	}
	c.Invalidate()
	return nil
}
