package hsapi

import (
	"context"
	"net/http"
)

// ApproveAuth approves a pending interactive auth or SSH check session.
func (c *Client) ApproveAuth(ctx context.Context, authID string) error {
	body := AuthApproveRequestBody{AuthId: &authID}
	if _, err := c.do(ctx, "approving auth session", http.MethodPost, "/api/v1/auth/approve", nil, body); err != nil {
		return err
	}
	c.Invalidate()
	return nil
}

// RejectAuth rejects a pending interactive auth or SSH check session.
func (c *Client) RejectAuth(ctx context.Context, authID string) error {
	body := AuthRejectRequestBody{AuthId: &authID}
	if _, err := c.do(ctx, "rejecting auth session", http.MethodPost, "/api/v1/auth/reject", nil, body); err != nil {
		return err
	}
	c.Invalidate()
	return nil
}

// RegisterAuth registers a node waiting in an interactive auth flow for user.
func (c *Client) RegisterAuth(ctx context.Context, authID, user string) (*Node, error) {
	body := AuthRegisterRequestBody{AuthId: &authID, User: &user}
	raw, err := c.do(ctx, "registering auth session", http.MethodPost, "/api/v1/auth/register", nil, body)
	if err != nil {
		return nil, err
	}
	c.Invalidate()

	var out AuthRegisterOutputBody
	if err := unmarshal(raw, "registering auth session", &out); err != nil {
		return nil, err
	}
	return &out.Node, nil
}
