/*
 * Copyright (C) 2026
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as
 * published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 */

import type { BaseNodeStyleProps } from '@antv/g6';
import { Badge, Circle, Icon, Label } from '@antv/g6';
import { nodeTexts } from './topologyGraph';

interface TopologyNodeStyle extends BaseNodeStyleProps {
  kind?: 'server' | 'identity' | 'device';
  name?: string;
  meta?: string;
  online?: boolean;
  deviceType?: string;
  accent?: string;
  // detailLevel 0 shows the glyph only, 1 adds the name, 2 also adds the meta line.
  detailLevel?: number;
  textColor?: string;
  mutedColor?: string;
  iconSurface?: string;
  iconColor?: string;
  labelBg?: string;
}

const SVG_PATHS: Record<string, string> = {
  hub: '<g transform="translate(0, 0.5)"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></g>',
  desktop: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
  laptop: '<path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/>',
  phone: '<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>',
  tablet: '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="12" x2="12.01" y1="18" y2="18"/>',
  server: '<rect width="20" height="8" x="2" y="2" rx="2"/><rect width="20" height="8" x="2" y="14" rx="2"/><line x1="6" x2="6.01" y1="6" y2="6"/><line x1="6" x2="6.01" y1="18" y2="18"/>',
};

function buildSvgDataUri(iconKey: string, color: string): string {
  const body = SVG_PATHS[iconKey] || SVG_PATHS.desktop;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export class TopologyNode extends Circle {
  public render(attributes: Required<TopologyNodeStyle>, container = this) {
    super.render(attributes, container);

    const [width, height] = this.getSize(attributes);
    const isServer = attributes.kind === 'server';
    const isIdentity = attributes.kind === 'identity';

    if (isIdentity) {
      this.upsert('glyph', Label, {
        x: 0,
        y: 1.5,
        text: attributes.name.charAt(0).toUpperCase(),
        fontSize: 15,
        fontWeight: 600,
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fill: attributes.iconColor,
        textAlign: 'center',
        textBaseline: 'middle',
        pointerEvents: 'none',
      }, container);
    } else {
      const iconSize = isServer ? 28 : 20;
      const iconKey = isServer ? 'hub' : (attributes.deviceType || 'desktop');
      this.upsert('glyph-icon', Icon, {
        x: 0,
        y: 0,
        width: iconSize,
        height: iconSize,
        src: buildSvgDataUri(iconKey, attributes.iconColor || '#1677ff'),
        pointerEvents: 'none',
      }, container);
    }

    const texts = nodeTexts(attributes.detailLevel ?? 2, attributes.name, attributes.meta ?? '');

    this.upsert('title', Label, {
      x: 0,
      y: height / 2 + 14,
      // At the widest zoom only the icon survives; a label nobody can read still
      // costs a text layout pass per node.
      text: texts.name,
      fontSize: isServer ? 11.5 : 10.5,
      fontWeight: isServer || isIdentity ? 600 : 500,
      fill: attributes.textColor,
      textAlign: 'center',
      wordWrap: true,
      wordWrapWidth: isServer ? 128 : 108,
      maxLines: 1,
      textOverflow: '...',
      background: Boolean(texts.name),
      backgroundFill: isServer || isIdentity ? attributes.iconSurface : (attributes.labelBg || attributes.iconSurface),
      backgroundStroke: isServer || isIdentity ? attributes.accent : 'transparent',
      backgroundLineWidth: isServer || isIdentity ? 1 : 0,
      backgroundRadius: isServer || isIdentity ? 6 : 4,
      padding: isServer || isIdentity ? [2, 7] : [1, 5],
      pointerEvents: 'none',
    }, container);

    this.upsert('meta', Label, {
      x: 0,
      y: height / 2 + (isServer || isIdentity ? 34 : 31),
      text: texts.meta,
      fontSize: 9.5,
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      fill: attributes.mutedColor,
      textAlign: 'center',
      wordWrap: true,
      wordWrapWidth: 140,
      maxLines: 1,
      textOverflow: '...',
      pointerEvents: 'none',
    }, container);

    this.upsert('status', Badge, {
      x: width / 2 - 2,
      y: -height / 2 + 2,
      text: '',
      padding: isServer ? 4.5 : 4,
      background: true,
      backgroundFill: attributes.online ? '#22c55e' : '#94a3b8',
      backgroundStroke: attributes.iconSurface,
      backgroundLineWidth: 2.5,
      pointerEvents: 'none',
    }, container);
  }
}
