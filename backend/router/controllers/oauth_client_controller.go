package controllers

import (
	"headscale-panel/pkg/unifyerror"
	"headscale-panel/router/services"

	"github.com/gin-gonic/gin"
)

// HeadscaleOAuthClientController manages Headscale v0 OAuth clients.
type HeadscaleOAuthClientController struct{}

func NewHeadscaleOAuthClientController() *HeadscaleOAuthClientController {
	return &HeadscaleOAuthClientController{}
}

type createOAuthClientRequest struct {
	Description string   `json:"description"`
	Scopes      []string `json:"scopes" binding:"required,min=1"`
	Tags        []string `json:"tags"`
}

func (c *HeadscaleOAuthClientController) List(ctx *gin.Context) {
	items, err := services.OAuthClientService.List(ctx.Request.Context(), ctx.GetUint("userID"))
	if err != nil {
		unifyerror.Fail(ctx, err)
		return
	}
	unifyerror.Success(ctx, gin.H{"items": items})
}

func (c *HeadscaleOAuthClientController) Create(ctx *gin.Context) {
	var req createOAuthClientRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		unifyerror.Fail(ctx, unifyerror.ErrBind)
		return
	}
	created, err := services.OAuthClientService.Create(ctx.Request.Context(), ctx.GetUint("userID"), req.Description, req.Scopes, req.Tags)
	if err != nil {
		unifyerror.Fail(ctx, err)
		return
	}
	unifyerror.Success(ctx, created)
}

func (c *HeadscaleOAuthClientController) Delete(ctx *gin.Context) {
	id := ctx.Param("id")
	if err := services.OAuthClientService.Delete(ctx.Request.Context(), ctx.GetUint("userID"), id); err != nil {
		unifyerror.Fail(ctx, err)
		return
	}
	unifyerror.Success(ctx, gin.H{"message": "oauth client deleted"})
}
