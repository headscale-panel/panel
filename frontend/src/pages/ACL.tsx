/*
 * Copyright (C) 2026
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as
 * published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <http://www.gnu.org/licenses/>.
 */

import type {
  DragEndEvent,
} from '@dnd-kit/core';
import type { GrantRuleValue } from '@/components/acl/GrantModal';
import type { ACLPolicy, IdentityOption, NormalizedResource } from '@/lib/normalizers';
import {
  CheckCircleFilled,
  CloseCircleFilled,
  CodeOutlined,
  CopyOutlined,
  DatabaseOutlined,
  DeleteOutlined,
  EditOutlined,
  GlobalOutlined,
  HolderOutlined,
  LoadingOutlined,
  PlusOutlined,
  ReloadOutlined,
  TagOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import {
  closestCenter,
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useRequest } from 'ahooks';
import { Alert, Button, Card, Empty, message, Popconfirm, Space, Spin, Tag, theme, Tooltip, Typography } from 'antd';
import { useCallback, useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import { aclApi } from '@/api';
import GrantModal from '@/components/acl/GrantModal';
import JsonEditorModal from '@/components/acl/JsonEditorModal';

import RuleModal from '@/components/acl/RuleModal';
import DashboardLayout from '@/components/DashboardLayout';
import PageHeaderStatCards from '@/components/PageHeaderStatCards';

import { useTheme } from '@/contexts/ThemeContext';
import { useTranslation } from '@/i18n/index';
import { ACLAction, ThemeMode } from '@/lib/enums';
import { loadACLPageData } from '@/lib/page-data';
import { hasPermission, PermissionCode } from '@/lib/permissions';
import { useAuthStore } from '@/lib/store';

const { Text, Title } = Typography;

interface ACLRule {
  id: number;
  name: string;
  sources: string[];
  destinations: string[];
  action: ACLAction;
  proto?: string;
}

interface DeviceItem {
  id: string;
  givenName: string;
  name: string;
  ipAddresses: string[];
  user?: { name: string };
}

type ResourceItem = NormalizedResource;
type HeadscaleUser = IdentityOption;

/* -- SortableRuleCard -- */

interface SortableRuleCardProps {
  id: string;
  children: React.ReactNode;
}

function SortableRuleCard({ id, children }: SortableRuleCardProps) {
  const t = useTranslation();
  const { token } = theme.useToken();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    position: 'relative' as const,
    zIndex: isDragging ? 50 : 'auto',
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <div style={{ background: token.colorBgContainer, border: `1px solid ${token.colorBorderSecondary}`, borderRadius: token.borderRadius, padding: 16 }}>
        <div className="flex items-start gap-2">
          <div
            {...listeners}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 24, paddingTop: 4, cursor: 'grab', color: token.colorTextSecondary }}
            title={t.acl.dragToSort}
          >
            <HolderOutlined className="text-18px" />
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export default function ACL() {
  const t = useTranslation();
  const { token } = theme.useToken();
  const [location, setLocation] = useLocation();
  const [initialLoading, setInitialLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rules, setRules] = useState<ACLRule[]>([]);
  const [policy, setPolicy] = useState<ACLPolicy | null>(null);
  // The token from the last read. Sent back on save so a concurrent edit is
  // detected instead of silently overwritten.
  const [policyUpdatedAt, setPolicyUpdatedAt] = useState('');

  const [aclGroups, setAclGroups] = useState<Record<string, string[]>>({});
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [headscaleUsers, setHeadscaleUsers] = useState<HeadscaleUser[]>([]);

  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showJsonEditor, setShowJsonEditor] = useState(false);
  const [jsonContent, setJsonContent] = useState('');
  const [editingRule, setEditingRule] = useState<ACLRule | null>(null);
  const [editingIndex, setEditingIndex] = useState<number>(-1);
  const [showGrantDialog, setShowGrantDialog] = useState(false);
  const [editingGrant, setEditingGrant] = useState<GrantRuleValue | null>(null);
  const [editingGrantIndex, setEditingGrantIndex] = useState(-1);

  // The theme context already knows whether it is dark. Observing the <html> class
  // to find out meant a MutationObserver per page and a value that could disagree
  // with whatever antd was rendering.
  const { user } = useAuthStore();
  const canUpdatePolicy = hasPermission(user, PermissionCode.ACLPolicyUpdate);
  const { resolvedTheme } = useTheme();
  const isDarkMode = resolvedTheme === ThemeMode.Dark;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );

  const { loading, refreshAsync } = useRequest(
    async () => loadACLPageData(),
    {
      onSuccess: ({ policy, policyUpdatedAt: token, devices, resources, identities }) => {
        setInitialLoading(false);
        setPolicyUpdatedAt(token ?? '');
        if (policy) {
          setPolicy(policy);
          setAclGroups(policy.groups || {});

          const parsedRules: ACLRule[] = (policy.acls || []).map((acl, index) => ({
            id: index + 1,
            name: acl['#ha-meta']?.name || t.acl.defaultRuleName.replace('{index}', String(index + 1)),
            sources: acl.src || [],
            destinations: acl.dst || [],
            action: acl.action as ACLAction,
            proto: acl.proto,
          }));
          setRules(parsedRules);
        } else {
          setPolicy(null);
          setAclGroups({});
          setRules([]);
        }

        setDevices(
          devices.map((device) => ({
            id: device.id,
            givenName: device.given_name || device.name,
            name: device.name,
            ipAddresses: device.ip_addresses,
            user: device.user ? { name: device.user.name } : undefined,
          })),
        );
        setResources(resources);
        setHeadscaleUsers(identities);
      },
      onError: (error) => {
        setInitialLoading(false);
        console.error('Failed to load ACL data:', error);
        message.error(t.acl.loadFailed);
      },
    },
  );

  const loadData = useCallback(async () => {
    await refreshAsync();
  }, [refreshAsync]);

  const handleOpenEditDialog = (rule: ACLRule, index: number) => {
    setEditingRule(rule);
    setEditingIndex(index);
    setShowAddDialog(true);
  };

  const handleDeleteRule = async (index: number) => {
    setSaving(true);
    try {
      await aclApi.deleteRuleByIndex({ index });
      message.success(t.acl.deleteRuleSuccess);
      loadData();
    } catch {
      message.error(t.acl.deleteRuleFailed);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGrant = async (index: number) => {
    if (!policy)
      return;
    setSaving(true);
    try {
      const grants = [...(policy.grants || [])];
      grants.splice(index, 1);
      await aclApi.updatePolicy({ ...policy, grants, expectedUpdatedAt: policyUpdatedAt });
      message.success(t.acl.grantDeleted);
      loadData();
    } catch {
      message.error(t.acl.grantSaveFailed);
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = async () => {
    try {
      const res = await aclApi.getPolicy();
      if (res) {
        const policyDoc = res && typeof res === 'object' && 'policy' in res
          ? (res as { policy?: unknown }).policy ?? {}
          : res;
        setJsonContent(JSON.stringify(policyDoc, null, 2));
        setShowJsonEditor(true);
      }
    } catch {
      message.error(t.acl.getPolicyFailed);
    }
  };

  const handleSyncResources = async () => {
    setSaving(true);
    try {
      await aclApi.syncResourcesAsHosts();
      message.success(t.acl.syncSuccess);
      loadData();
    } catch {
      message.error(t.acl.syncFailed);
    } finally {
      setSaving(false);
    }
  };

  const handleDragEnd = useCallback(async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id)
      return;

    const oldIndex = Number.parseInt((active.id as string).split('-')[1]);
    const newIndex = Number.parseInt((over.id as string).split('-')[1]);

    const newRules = arrayMove(rules, oldIndex, newIndex);
    setRules(newRules);

    if (policy) {
      const newPolicy = { ...policy };
      newPolicy.acls = newRules.map((rule) => ({
        '#ha-meta': { name: rule.name, open: true },
        'action': rule.action,
        'proto': rule.proto,
        'src': rule.sources,
        'dst': rule.destinations,
      }));
      try {
        await aclApi.updatePolicy({ ...newPolicy, expectedUpdatedAt: policyUpdatedAt });
        message.success(t.acl.orderUpdated);
        loadData();
      } catch {
        loadData();
      }
    }
  }, [rules, policy]);

  const stats = {
    total: rules.length + (policy?.grants?.length || 0),
    allow: rules.filter((r) => r.action === ACLAction.Accept).length,
    deny: rules.filter((r) => r.action === ACLAction.Deny).length,
    groups: Object.keys(aclGroups).length,
    tags: policy?.tagOwners ? Object.keys(policy.tagOwners).length : 0,
    hosts: policy?.hosts ? Object.keys(policy.hosts).length : 0,
  };

  const highlightedTag = useMemo(() => {
    const query = location.includes('?') ? location.slice(location.indexOf('?') + 1) : '';
    return new URLSearchParams(query).get('tag') || '';
  }, [location]);

  const navigateToDevicesByTag = (tag: string) => {
    setLocation(`/devices?tag=${encodeURIComponent(tag)}&identity=tagged`);
  };

  const extractRuleTag = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed.startsWith('tag:')) {
      return '';
    }
    if (trimmed.endsWith(':*')) {
      return trimmed.slice(0, -2);
    }
    return trimmed;
  };

  if (initialLoading && loading) {
    return (
      <DashboardLayout>
        <div className="flex justify-center items-center p-20">
          <Spin indicator={<LoadingOutlined className="text-32px" />} />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="app-page-stack">
        <div className="page-header-row">
          <div>
            <Title level={4} className="page-title">{t.acl.title}</Title>
            <Text type="secondary">{t.acl.description}</Text>
          </div>
          <Space wrap>
            <Tooltip title={t.common.actions.refresh}>
              <Button icon={<ReloadOutlined spin={saving} />} onClick={loadData} disabled={saving} aria-label={t.common.actions.refresh} />
            </Tooltip>
            {canUpdatePolicy && (
              <>
                <Button
                  onClick={async () => {
                    try {
                      await aclApi.reload();
                      message.success(t.acl.syncSuccess);
                      void loadData();
                    } catch (err: any) {
                      message.error(err?.message || t.common.errors.operationFailed);
                    }
                  }}
                  disabled={saving}
                >
                  {t.acl.reloadPolicy || t.common.actions.refresh}
                </Button>
                <Button data-tour-id="acl-sync" icon={<DatabaseOutlined />} onClick={handleSyncResources} disabled={saving}>{t.acl.syncResources}</Button>
                <Button data-tour-id="acl-json" icon={<CodeOutlined />} onClick={handleExportJson}>{t.acl.jsonEditor}</Button>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    setEditingGrant(null);
                    setEditingGrantIndex(-1);
                    setShowGrantDialog(true);
                  }}
                >
                  {t.acl.addGrant}
                </Button>
                <Button
                  icon={<PlusOutlined />}
                  data-tour-id="acl-add-rule"
                  onClick={() => {
                    setEditingRule(null);
                    setEditingIndex(-1);
                    setShowAddDialog(true);
                  }}
                >
                  {t.acl.addRule}
                </Button>
              </>
            )}
          </Space>
        </div>

        {highlightedTag && (
          <Alert
            showIcon
            type="info"
            message={t.acl.tagFilterHint.replace('{tag}', highlightedTag)}
          />
        )}

        {/* Stats Grid */}
        <PageHeaderStatCards
          minCardWidth={150}
          items={[
            { label: t.acl.totalRules, value: stats.total, icon: <CodeOutlined className="stat-icon-primary" />, watermark: 'ALL' },
            { label: t.acl.allowRules, value: stats.allow, icon: <CheckCircleFilled className="stat-icon-success" />, watermark: 'OK' },
            { label: t.acl.denyRules, value: stats.deny, icon: <CloseCircleFilled className="text-28px text-#ff4d4f" />, watermark: 'DENY' },
            { label: t.acl.groupsLabel, value: stats.groups, icon: <TeamOutlined className="stat-icon-primary" />, watermark: 'GRP' },
            { label: t.acl.tagsLabel, value: stats.tags, icon: <TagOutlined className="stat-icon-success" />, watermark: 'TAG' },
            { label: t.acl.hostsResources, value: stats.hosts, icon: <GlobalOutlined className="stat-icon-accent" />, watermark: 'HOST' },
          ]}
        />

        <Card>
          <div className="flex items-start justify-between flex-wrap gap-4 mb-4">
            <div>
              <Title level={5} className="mt-0! mb-1!">{t.acl.grantsTitle}</Title>
              <Text type="secondary" className="text-13px">{t.acl.grantsDesc}</Text>
            </div>
            <Tag color="blue">{t.acl.recommended}</Tag>
          </div>
          {(policy?.grants || []).length === 0
            ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t.acl.noGrants} />
            : (
                <Space direction="vertical" className="w-full" size={12}>
                  {(policy?.grants || []).map((grant, index) => {
                    const capabilities = typeof grant.ip === 'string' ? [grant.ip] : grant.ip || [];
                    return (
                      <div key={index} style={{ display: 'flex', gap: 12, padding: 16, border: `1px solid ${token.colorBorderSecondary}`, borderRadius: token.borderRadius }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: '50%', background: token.colorBgLayout, flexShrink: 0 }}>{index + 1}</div>
                        <div className="flex-1 min-w-0">
                          <div className="flex gap-2 flex-wrap mb-2">
                            {grant.src.map((value) => <Tag key={`src-${value}`} color="blue">{value}</Tag>)}
                            <span style={{ color: token.colorTextSecondary }}>→</span>
                            {grant.dst.map((value) => <Tag key={`dst-${value}`} color="orange">{value}</Tag>)}
                          </div>
                          <Space size={[4, 4]} wrap>
                            {capabilities.map((value) => <Tag key={value} color="green">{value}</Tag>)}
                            {grant.app && (
                              <Tag color="purple">
                                app ×
                                {Object.keys(grant.app).length}
                              </Tag>
                            )}
                            {grant.via?.map((value) => (
                              <Tag key={value}>
                                {t.acl.via}
                                :
                                {' '}
                                {value}
                              </Tag>
                            ))}
                          </Space>
                        </div>
                        <Space size={4}>
                          {canUpdatePolicy && (
                            <Button type="text" size="small" icon={<EditOutlined />} onClick={() => { setEditingGrant(grant); setEditingGrantIndex(index); setShowGrantDialog(true); }} />
                          )}
                          <Button type="text" size="small" icon={<CopyOutlined />} onClick={() => { navigator.clipboard.writeText(JSON.stringify(grant, null, 2)); message.success(t.acl.ruleCopied); }} />
                          {canUpdatePolicy && (
                            <Button type="text" size="small" danger icon={<DeleteOutlined />} disabled={saving} onClick={() => handleDeleteGrant(index)} />
                          )}
                        </Space>
                      </div>
                    );
                  })}
                </Space>
              )}
        </Card>

        <Card>
          <div className="flex items-start justify-between flex-wrap gap-4 mb-4">
            <div>
              <Title level={5} className="mt-0! mb-1!">{t.acl.policyFeaturesTitle}</Title>
              <Text type="secondary" className="text-13px">{t.acl.policyFeaturesDesc}</Text>
            </div>
            {canUpdatePolicy && (
              <Button size="small" icon={<CodeOutlined />} onClick={handleExportJson}>{t.acl.editAdvanced}</Button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {[
              { label: t.acl.nodeAttrsFeature, value: policy?.nodeAttrs?.length || 0 },
              { label: t.acl.sshFeature, value: policy?.ssh?.length || 0 },
              { label: t.acl.sshTestsFeature, value: policy?.sshTests?.length || 0 },
              { label: t.acl.autoApproversFeature, value: Object.keys(policy?.autoApprovers?.routes || {}).length },
            ].map((feature) => (
              <div
                key={feature.label}
                className="flex flex-col justify-between gap-2"
                style={{
                  padding: '14px 16px',
                  border: `1px solid ${token.colorBorderSecondary}`,
                  borderRadius: token.borderRadius,
                  background: token.colorBgLayout,
                }}
              >
                <Text type="secondary" className="text-12px">{feature.label}</Text>
                <Text
                  strong
                  className="text-22px leading-none font-mono"
                  style={{ color: feature.value > 0 ? token.colorPrimary : token.colorText }}
                >
                  {feature.value}
                </Text>
              </div>
            ))}
            <div
              className="flex flex-col justify-between gap-2"
              style={{
                padding: '14px 16px',
                border: `1px solid ${token.colorBorderSecondary}`,
                borderRadius: token.borderRadius,
                background: token.colorBgLayout,
              }}
            >
              <Text type="secondary" className="text-12px">{t.acl.randomizePortFeature}</Text>
              <div>
                <Tag color={policy?.randomizeClientPort ? 'success' : 'default'} className="m-0!">
                  {policy?.randomizeClientPort ? t.common.status.enabled : t.common.status.disabled}
                </Tag>
              </div>
            </div>
          </div>
        </Card>

        {/* Rule List */}
        <Card>
          <div className="flex items-center gap-2 mb-1">
            <Text strong className="text-16px leading-none">{t.acl.ruleListTitle}</Text>
            <Tag className="m-0! leading-5">{t.acl.legacy}</Tag>
          </div>
          <Text type="secondary" className="text-13px block mb-4">{t.acl.ruleListDesc}</Text>

          {rules.length === 0
            ? (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={(
                    <Space direction="vertical" size={2}>
                      <Text>{t.acl.noRules}</Text>
                      <Text type="secondary" className="text-13px">{t.acl.noRulesHint}</Text>
                    </Space>
                  )}
                  style={{ padding: '48px 0' }}
                />
              )
            : (
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                  <SortableContext items={rules.map((_, i) => `rule-${i}`)} strategy={verticalListSortingStrategy}>
                    <Space direction="vertical" className="w-full" size={12}>
                      {rules.map((rule, index) => (
                        <SortableRuleCard key={`rule-${index}`} id={`rule-${index}`}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: '50%', background: token.colorBgLayout, fontSize: 13, fontWeight: 500, flexShrink: 0 }}>{index + 1}</div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-2">
                              <Text strong className="text-16px">{rule.name}</Text>
                              <Tag color={rule.action === ACLAction.Accept ? 'success' : 'error'}>{rule.action === ACLAction.Accept ? t.acl.allow : t.acl.deny}</Tag>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap text-13px">
                              <Space size={4} wrap>
                                {rule.sources.map((src, idx) => {
                                  const tagValue = extractRuleTag(src);
                                  const isHighlighted = highlightedTag && tagValue === highlightedTag;
                                  return (
                                    <Tag
                                      key={idx}
                                      color={isHighlighted ? 'gold' : 'blue'}
                                      className={tagValue ? 'cursor-pointer' : ''}
                                      onClick={tagValue ? () => navigateToDevicesByTag(tagValue) : undefined}
                                    >
                                      {src}
                                    </Tag>
                                  );
                                })}
                              </Space>
                              <span style={{ color: token.colorTextSecondary }}>→</span>
                              <Space size={4} wrap>
                                {rule.destinations.map((dest, idx) => {
                                  const tagValue = extractRuleTag(dest);
                                  const isHighlighted = highlightedTag && tagValue === highlightedTag;
                                  return (
                                    <Tag
                                      key={idx}
                                      color={isHighlighted ? 'gold' : 'orange'}
                                      className={tagValue ? 'cursor-pointer' : ''}
                                      onClick={tagValue ? () => navigateToDevicesByTag(tagValue) : undefined}
                                    >
                                      {dest}
                                    </Tag>
                                  );
                                })}
                              </Space>
                            </div>
                          </div>
                          <Space size={4} className="flex-shrink-0">
                            {canUpdatePolicy && (
                              <Tooltip title={t.common.actions.edit}><Button type="text" size="small" icon={<EditOutlined />} onClick={() => handleOpenEditDialog(rule, index)} /></Tooltip>
                            )}
                            <Tooltip title={t.acl.copy}><Button type="text" size="small" icon={<CopyOutlined />} onClick={() => { navigator.clipboard.writeText(JSON.stringify(rule, null, 2)); message.success(t.acl.ruleCopied); }} /></Tooltip>
                            {canUpdatePolicy && (
                              <Tooltip title={t.common.actions.delete}>
                                <Popconfirm
                                  title={t.common.actions.delete}
                                  description={t.acl.confirmDeleteRule || 'Are you sure you want to delete this ACL rule?'}
                                  onConfirm={() => handleDeleteRule(index)}
                                  okButtonProps={{ danger: true, loading: saving }}
                                >
                                  <Button type="text" size="small" danger icon={<DeleteOutlined />} disabled={saving} />
                                </Popconfirm>
                              </Tooltip>
                            )}
                          </Space>
                        </SortableRuleCard>
                      ))}
                    </Space>
                  </SortableContext>
                </DndContext>
              )}
        </Card>

        {/* Info Cards: Groups / Tags / Hosts */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <div className="flex items-center gap-2 mb-4">
              <TeamOutlined className="text-18px" />
              <Text strong className="text-15px">{t.acl.aclGroups}</Text>
            </div>
            {Object.keys(aclGroups).length === 0
              ? (<Text type="secondary" className="text-13px">{t.acl.noGroups}</Text>)
              : (
                  <div className="scroll-area">
                    <Space direction="vertical" className="w-full" size={8}>
                      {Object.entries(aclGroups).map(([groupName, members]) => (
                        <div key={groupName} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: 8, borderRadius: token.borderRadius, background: token.colorBgLayout }}>
                          <Tag>{groupName}</Tag>
                          <Space size={4} wrap>{members.map((member, idx) => (<Text key={idx} type="secondary" className="text-13px">{member}</Text>))}</Space>
                        </div>
                      ))}
                    </Space>
                  </div>
                )}
          </Card>

          <Card>
            <div className="flex items-center gap-2 mb-4">
              <TagOutlined className="text-18px" />
              <Text strong className="text-15px">{t.acl.tagOwnersTitle}</Text>
            </div>
            {!policy?.tagOwners || Object.keys(policy.tagOwners).length === 0
              ? (<Text type="secondary" className="text-13px">{t.acl.noTagOwners}</Text>)
              : (
                  <div className="scroll-area">
                    <Space direction="vertical" className="w-full" size={8}>
                      {Object.entries(policy.tagOwners).map(([tagName, owners]) => (
                        <div key={tagName} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: 8, borderRadius: token.borderRadius, background: token.colorBgLayout }}>
                          <Tag color="green" className="cursor-pointer" onClick={() => navigateToDevicesByTag(tagName)}>{tagName}</Tag>
                          <Space size={4} wrap>{owners.map((owner, idx) => (<Text key={idx} type="secondary" className="text-13px">{owner}</Text>))}</Space>
                        </div>
                      ))}
                    </Space>
                  </div>
                )}
          </Card>

          <Card>
            <div className="flex items-center gap-2 mb-4">
              <GlobalOutlined className="text-18px" />
              <Text strong className="text-15px">{t.acl.hostAliases}</Text>
            </div>
            {!policy?.hosts || Object.keys(policy.hosts).length === 0
              ? (<Text type="secondary" className="text-13px">{t.acl.noHosts}</Text>)
              : (
                  <div className="scroll-area">
                    <Space direction="vertical" className="w-full" size={8}>
                      {Object.entries(policy.hosts).map(([hostName, ip]) => (
                        <div key={hostName} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 8, borderRadius: token.borderRadius, background: token.colorBgLayout }}>
                          <Tag>{hostName}</Tag>
                          <Text type="secondary" code className="text-13px">{ip}</Text>
                        </div>
                      ))}
                    </Space>
                  </div>
                )}
          </Card>
        </div>

        <RuleModal
          open={showAddDialog}
          editingRule={editingRule}
          editingIndex={editingIndex}
          policy={policy}
          aclGroups={aclGroups}
          devices={devices}
          resources={resources}
          identities={headscaleUsers}
          onCancel={() => { setShowAddDialog(false); setEditingRule(null); setEditingIndex(-1); }}
          onSuccess={loadData}
        />

        <GrantModal
          open={showGrantDialog}
          editingGrant={editingGrant}
          editingIndex={editingGrantIndex}
          policy={policy}
          policyUpdatedAt={policyUpdatedAt}
          onCancel={() => { setShowGrantDialog(false); setEditingGrant(null); setEditingGrantIndex(-1); }}
          onSuccess={loadData}
        />

        <JsonEditorModal
          open={showJsonEditor}
          initialJson={jsonContent}
          isDarkMode={isDarkMode}
          onCancel={() => setShowJsonEditor(false)}
          onSuccess={loadData}
        />
      </div>
    </DashboardLayout>
  );
}
