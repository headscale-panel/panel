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

import type { ColumnsType } from 'antd/es/table';
import { ApiOutlined, CloudServerOutlined, DeleteOutlined, EditOutlined, GlobalOutlined, PlusOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { useRequest } from 'ahooks';
import { Button, Card, Input, message, Modal, Space, Table, theme, Tooltip, Typography } from 'antd';
import { useState } from 'react';
import { resourceApi } from '@/api';
import DashboardLayout from '@/components/DashboardLayout';
import PageHeaderStatCards from '@/components/PageHeaderStatCards';
import ResourceModal from '@/components/resources/ResourceModal';
import { useTranslation } from '@/i18n/index';
import { hasPermission, PermissionCode } from '@/lib/permissions';
import { useAuthStore } from '@/lib/store';

const { Title, Text } = Typography;

interface Resource {
  ID: number;
  CreatedAt: string;
  UpdatedAt: string;
  name: string;
  ip_address: string;
  port: string;
  description?: string;
}

export default function Resources() {
  const t = useTranslation();
  const { user } = useAuthStore();
  const canCreate = hasPermission(user, PermissionCode.ACLResourceCreate);
  const canUpdate = hasPermission(user, PermissionCode.ACLResourceUpdate);
  const canDelete = hasPermission(user, PermissionCode.ACLResourceDelete);
  const { token: themeToken } = theme.useToken();
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<Resource | null>(null);

  const { data: listData, loading, refresh } = useRequest(
    async () => resourceApi.list({ page, pageSize, keyword: searchQuery || undefined }),
    {
      refreshDeps: [page, pageSize, searchQuery],
      onError: (_error: any) => {
        message.error(t.resources.loadFailed);
      },
    },
  );

  const resources: Resource[] = (listData?.list || []) as any;
  const total = listData?.total || 0;

  const handleEdit = (resource: Resource) => {
    setEditingResource(resource);
    setDialogOpen(true);
  };

  const handleDelete = (resource: Resource) => {
    Modal.confirm({
      title: t.common.actions.delete,
      content: t.resources.confirmDelete.replace('{name}', resource.name),
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await resourceApi.delete({ id: resource.ID });
          message.success(t.resources.deleteSuccess);
          refresh();
        } catch (error: any) {
          message.error(t.resources.deleteFailed + (error.message || ''));
        }
      },
    });
  };

  const openCreateDialog = () => {
    setEditingResource(null);
    setDialogOpen(true);
  };

  const columns: ColumnsType<Resource> = [
    {
      title: t.resources.tableName,
      dataIndex: 'name',
      key: 'name',
      render: (name: string) => (
        <span>
          <CloudServerOutlined style={{ marginRight: 6, color: themeToken.colorTextSecondary }} />
          <Text strong>{name}</Text>
        </span>
      ),
    },
    {
      title: t.resources.tableIp,
      dataIndex: 'ip_address',
      key: 'ip_address',
      render: (ip: string) => <Text code>{ip}</Text>,
    },
    {
      title: t.resources.tablePort,
      dataIndex: 'port',
      key: 'port',
      render: (port: string) => port ? <Text code>{port}</Text> : <Text type="secondary">{t.resources.allPorts}</Text>,
    },
    {
      title: t.resources.tableDesc,
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      render: (desc: string) => <Text type="secondary">{desc || '-'}</Text>,
    },
    {
      title: t.resources.tableCreatedAt,
      dataIndex: 'CreatedAt',
      key: 'CreatedAt',
      render: (d: string) => new Date(d).toLocaleString('zh-CN'),
    },
    ...(canUpdate || canDelete
      ? [{
          title: t.resources.tableActions,
          key: 'actions',
          align: 'right' as const,
          render: (_: any, record: Resource) => (
            <Space>
              {canUpdate && (
                <Tooltip title={t.common.actions.edit}>
                  <Button type="text" icon={<EditOutlined />} size="small" onClick={() => handleEdit(record)} />
                </Tooltip>
              )}
              {canDelete && (
                <Tooltip title={t.common.actions.delete}>
                  <Button type="text" danger icon={<DeleteOutlined />} size="small" onClick={() => handleDelete(record)} />
                </Tooltip>
              )}
            </Space>
          ),
        }]
      : []),
  ];

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-6">
        {/* Page Header */}
        <div className="page-header-row">
          <div>
            <Title level={4} className="m-0">{t.resources.title}</Title>
            <Text type="secondary">{t.resources.description}</Text>
          </div>
          <Space>
            <Button icon={<ReloadOutlined spin={loading} />} onClick={refresh} loading={loading}>{t.common.actions.refresh}</Button>
            {canCreate && (
              <Button type="primary" icon={<PlusOutlined />} onClick={openCreateDialog} data-tour-id="resources-create">{t.resources.addResource}</Button>
            )}
          </Space>
        </div>

        {/* Stats */}
        <PageHeaderStatCards
          minCardWidth={200}
          gap={16}
          items={[
            { label: t.resources.totalResources, value: resources.length, icon: <CloudServerOutlined className="stat-icon-primary" />, watermark: 'ALL' },
            { label: t.resources.withPort, value: resources.filter((r) => r.port).length, icon: <ApiOutlined className="stat-icon-success" />, watermark: 'PORT' },
            { label: t.resources.withoutPort, value: resources.filter((r) => !r.port).length, icon: <GlobalOutlined className="stat-icon-warn" />, watermark: 'ANY' },
          ]}
        />

        {/* Table */}
        <Card>
          <div className="mb-4">
            <Input data-tour-id="resources-search" prefix={<SearchOutlined />} placeholder={t.resources.searchPlaceholder} value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }} className="max-w-90" allowClear />
          </div>
          <Table
            columns={columns}
            dataSource={resources}
            rowKey="ID"
            loading={loading}
            pagination={{
              current: page,
              pageSize,
              total,
              onChange: (p, ps) => { setPage(p); setPageSize(ps); },
              showSizeChanger: true,
              pageSizeOptions: [10, 20, 50, 100],
              showTotal: (totalCount) => t.common.pagination.totalRecords.replace('{total}', String(totalCount)),
            }}
            locale={{ emptyText: t.resources.noData }}
          />
        </Card>

        <ResourceModal
          open={dialogOpen}
          editingResource={editingResource}
          onCancel={() => setDialogOpen(false)}
          onSuccess={() => { setDialogOpen(false); refresh(); }}
        />
      </div>
    </DashboardLayout>
  );
}
