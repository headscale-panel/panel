package hsapi

import (
	"context"
	"net/http"
	"net/url"
	"strconv"
)

// OAuthClientUserRef is the owner reference on a Headscale v0 OAuth client.
type OAuthClientUserRef struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	DisplayName string `json:"displayName,omitempty"`
}

// OAuthClient mirrors the /api/headscale/v0/oauth-clients item shape.
type OAuthClient struct {
	ID          string              `json:"id"`
	Description string              `json:"description"`
	Scopes      []string            `json:"scopes"`
	Tags        []string            `json:"tags"`
	CreatedBy   *OAuthClientUserRef `json:"createdBy"`
	Created     *string             `json:"created"`
	State       string              `json:"state"`
	Revoked     *string             `json:"revoked"`
	Removal     *string             `json:"removal"`
}

// CreatedOAuthClient extends OAuthClient with the one-time client secret.
type CreatedOAuthClient struct {
	OAuthClient
	Key string `json:"key"`
}

// TagNodeRef identifies a node carrying an ACL tag.
type TagNodeRef struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// TagInfo mirrors an entry from GET /api/headscale/v0/tags.
type TagInfo struct {
	Tag       string       `json:"tag"`
	InPolicy  bool         `json:"inPolicy"`
	NodeCount int64        `json:"nodeCount"`
	Nodes     []TagNodeRef `json:"nodes"`
}

// ListOAuthClients returns all OAuth clients from /api/headscale/v0/oauth-clients.
func (c *Client) ListOAuthClients(ctx context.Context) ([]OAuthClient, error) {
	var out struct {
		OAuthClients []OAuthClient `json:"oauthClients"`
	}
	if err := c.getJSON(ctx, "listing OAuth clients", "/api/headscale/v0/oauth-clients", nil, &out); err != nil {
		return nil, err
	}
	return out.OAuthClients, nil
}

// CreateOAuthClient creates a Headscale OAuth client and returns the one-time secret.
func (c *Client) CreateOAuthClient(ctx context.Context, description string, scopes, tags []string) (*CreatedOAuthClient, error) {
	body := map[string]any{
		"scopes": scopes,
	}
	if description != "" {
		body["description"] = description
	}
	if len(tags) > 0 {
		body["tags"] = tags
	}
	raw, err := c.do(ctx, "creating OAuth client", http.MethodPost, "/api/headscale/v0/oauth-clients", nil, body)
	if err != nil {
		return nil, err
	}
	c.Invalidate()

	var out CreatedOAuthClient
	if err := unmarshal(raw, "creating OAuth client", &out); err != nil {
		return nil, err
	}
	return &out, nil
}

// DeleteOAuthClient revokes and deletes an OAuth client by ID.
func (c *Client) DeleteOAuthClient(ctx context.Context, id string) error {
	path := "/api/headscale/v0/oauth-clients/" + url.PathEscape(id)
	if _, err := c.do(ctx, "deleting OAuth client", http.MethodDelete, path, nil, nil); err != nil {
		return err
	}
	c.Invalidate()
	return nil
}

// SetNodeApproval approves or unapproves a node (and all nodes on the same device).
func (c *Client) SetNodeApproval(ctx context.Context, id uint64, approved bool) error {
	path := "/api/headscale/v0/nodes/" + strconv.FormatUint(id, 10) + "/approval"
	body := map[string]bool{"approved": approved}
	if _, err := c.do(ctx, "setting node approval", http.MethodPut, path, nil, body); err != nil {
		return err
	}
	c.Invalidate()
	return nil
}

// UpdateNodeClient asks a node to update its Tailscale client.
func (c *Client) UpdateNodeClient(ctx context.Context, id uint64) error {
	path := "/api/headscale/v0/nodes/" + strconv.FormatUint(id, 10) + "/update-client"
	if _, err := c.do(ctx, "requesting node client update", http.MethodPost, path, nil, nil); err != nil {
		return err
	}
	c.Invalidate()
	return nil
}

// ReloadPolicy reloads the ACL policy from disk (policy.mode: file).
func (c *Client) ReloadPolicy(ctx context.Context) error {
	if _, err := c.do(ctx, "reloading policy", http.MethodPost, "/api/headscale/v0/policy/reload", nil, nil); err != nil {
		return err
	}
	c.Invalidate()
	return nil
}

// ListTags returns all ACL tags and their associated nodes.
func (c *Client) ListTags(ctx context.Context) ([]TagInfo, error) {
	var out struct {
		Tags []TagInfo `json:"tags"`
	}
	if err := c.getJSON(ctx, "listing tags", "/api/headscale/v0/tags", nil, &out); err != nil {
		return nil, err
	}
	return out.Tags, nil
}
