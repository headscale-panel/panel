package controllers

import (
	"strconv"

	"headscale-panel/pkg/unifyerror"
	"headscale-panel/router/services"

	"github.com/gin-gonic/gin"
)

// HeadscaleAPIKeyController manages Headscale server API keys.
type HeadscaleAPIKeyController struct{}

func NewHeadscaleAPIKeyController() *HeadscaleAPIKeyController {
	return &HeadscaleAPIKeyController{}
}

type createAPIKeyRequest struct {
	Expiration string `json:"expiration"`
}

type expireAPIKeyRequest struct {
	ID     uint64 `json:"id"`
	Prefix string `json:"prefix"`
}

// List godoc
// @Summary List Headscale API keys
// @Tags headscale-apikeys
// @Produce json
// @Success 200 {object} unifyerror.Response{data=object}
// @Security BearerAuth
// @Router /system/hs/apikeys [get]
func (c *HeadscaleAPIKeyController) List(ctx *gin.Context) {
	keys, err := services.APIKeyService.List(ctx.Request.Context(), ctx.GetUint("userID"))
	if err != nil {
		unifyerror.Fail(ctx, err)
		return
	}
	unifyerror.Success(ctx, gin.H{"items": keys})
}

// Create godoc
// @Summary Create a Headscale API key
// @Tags headscale-apikeys
// @Accept json
// @Produce json
// @Param body body createAPIKeyRequest false "Optional expiration"
// @Success 200 {object} unifyerror.Response{data=object}
// @Security BearerAuth
// @Router /system/hs/apikeys [post]
func (c *HeadscaleAPIKeyController) Create(ctx *gin.Context) {
	var req createAPIKeyRequest
	if ctx.Request.ContentLength > 0 {
		if err := ctx.ShouldBindJSON(&req); err != nil {
			unifyerror.Fail(ctx, unifyerror.ErrBind)
			return
		}
	}
	rawKey, err := services.APIKeyService.Create(ctx.Request.Context(), ctx.GetUint("userID"), req.Expiration)
	if err != nil {
		unifyerror.Fail(ctx, err)
		return
	}
	unifyerror.Success(ctx, gin.H{"api_key": rawKey})
}

// Expire godoc
// @Summary Expire a Headscale API key
// @Tags headscale-apikeys
// @Accept json
// @Produce json
// @Param body body expireAPIKeyRequest true "Key ID or prefix"
// @Success 200 {object} unifyerror.Response
// @Security BearerAuth
// @Router /system/hs/apikeys/expire [post]
func (c *HeadscaleAPIKeyController) Expire(ctx *gin.Context) {
	var req expireAPIKeyRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		unifyerror.Fail(ctx, unifyerror.ErrBind)
		return
	}
	if err := services.APIKeyService.Expire(ctx.Request.Context(), ctx.GetUint("userID"), req.ID, req.Prefix); err != nil {
		unifyerror.Fail(ctx, err)
		return
	}
	unifyerror.Success(ctx, gin.H{"message": "api key expired"})
}

// Delete godoc
// @Summary Delete a Headscale API key
// @Tags headscale-apikeys
// @Produce json
// @Param prefix path string true "Key prefix"
// @Param id query int false "Optional numeric key ID"
// @Success 200 {object} unifyerror.Response
// @Security BearerAuth
// @Router /system/hs/apikeys/{prefix} [delete]
func (c *HeadscaleAPIKeyController) Delete(ctx *gin.Context) {
	prefix := ctx.Param("prefix")
	var id uint64
	if rawID := ctx.Query("id"); rawID != "" {
		parsed, err := strconv.ParseUint(rawID, 10, 64)
		if err != nil {
			unifyerror.Fail(ctx, unifyerror.WrongParam("id"))
			return
		}
		id = parsed
	}
	if err := services.APIKeyService.Delete(ctx.Request.Context(), ctx.GetUint("userID"), prefix, id); err != nil {
		unifyerror.Fail(ctx, err)
		return
	}
	unifyerror.Success(ctx, gin.H{"message": "api key deleted"})
}
