import type { HeadscaleOAuthClient } from '@/api/panel-settings.types';
import { CopyOutlined, DeleteOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Modal, Popconfirm, Select, Space, Table, Tag, Typography } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { hsOAuthClientsApi } from '@/api/panel-settings';

const { Text } = Typography;

const OAUTH_SCOPES = [
  'all',
  'all:read',
  'auth_keys',
  'auth_keys:read',
  'oauth_keys',
  'oauth_keys:read',
  'devices:core',
  'devices:core:read',
  'devices:routes',
  'devices:routes:read',
  'devices:posture_attributes',
  'devices:posture_attributes:read',
  'policy_file',
  'policy_file:read',
  'feature_settings',
  'feature_settings:read',
  'users',
  'users:read',
];

interface Props {
  message: {
    success: (msg: string) => void;
    error: (msg: string) => void;
  };
}

export function HeadscaleOAuthClientsPanel({ message }: Props) {
  const [items, setItems] = useState<HeadscaleOAuthClient[]>([]);
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [description, setDescription] = useState('');
  const [scopes, setScopes] = useState<string[]>(['all:read']);
  const [tags, setTags] = useState<string[]>([]);
  const [mintedSecret, setMintedSecret] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hsOAuthClientsApi.list();
      setItems(res?.items ?? []);
    } catch (err: any) {
      message.error(err?.message || 'Failed to load OAuth clients');
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async () => {
    if (scopes.length === 0) {
      message.error('Select at least one scope');
      return;
    }
    setCreating(true);
    try {
      const res = await hsOAuthClientsApi.create({
        description: description.trim() || undefined,
        scopes,
        tags: tags.length > 0 ? tags : undefined,
      });
      setMintedSecret(res?.key ?? '');
      message.success('OAuth client created');
      void load();
    } catch (err: any) {
      message.error(err?.message || 'Failed to create OAuth client');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await hsOAuthClientsApi.delete(id);
      message.success('OAuth client revoked');
      void load();
    } catch (err: any) {
      message.error(err?.message || 'Failed to revoke OAuth client');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <Text type="secondary">
          Manage Headscale v0.30 OAuth clients (
          <code>/api/headscale/v0/oauth-clients</code>
          ).
        </Text>
        <Space>
          <Button icon={<ReloadOutlined spin={loading} />} onClick={load} loading={loading}>
            Refresh
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setMintedSecret('');
              setDescription('');
              setScopes(['all:read']);
              setTags([]);
              setCreateOpen(true);
            }}
          >
            Create OAuth Client
          </Button>
        </Space>
      </div>

      <Table
        rowKey="id"
        loading={loading}
        dataSource={items}
        pagination={false}
        columns={[
          { title: 'ID', dataIndex: 'id', key: 'id' },
          { title: 'Description', dataIndex: 'description', key: 'description', render: (v: string) => v || '—' },
          {
            title: 'Scopes',
            dataIndex: 'scopes',
            key: 'scopes',
            render: (list: string[]) => (
              <Space wrap size={4}>
                {(list ?? []).map((s) => <Tag key={s} color="blue">{s}</Tag>)}
              </Space>
            ),
          },
          {
            title: 'Tags',
            dataIndex: 'tags',
            key: 'tags',
            render: (list: string[]) => (list?.length ? list.map((tg) => <Tag key={tg}>{tg}</Tag>) : '—'),
          },
          {
            title: 'State',
            dataIndex: 'state',
            key: 'state',
            render: (v: string) => <Tag color={v === 'valid' ? 'green' : 'red'}>{v}</Tag>,
          },
          {
            title: 'Actions',
            key: 'actions',
            width: 110,
            render: (_: unknown, record: HeadscaleOAuthClient) => (
              <Popconfirm title="Revoke this OAuth client?" onConfirm={() => handleDelete(record.id)}>
                <Button size="small" danger icon={<DeleteOutlined />}>
                  Revoke
                </Button>
              </Popconfirm>
            ),
          },
        ]}
      />

      <Modal
        title="Create Headscale OAuth Client"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        footer={
          mintedSecret
            ? [
                <Button key="close" type="primary" onClick={() => setCreateOpen(false)}>
                  Done
                </Button>,
              ]
            : [
                <Button key="cancel" onClick={() => setCreateOpen(false)}>
                  Cancel
                </Button>,
                <Button key="create" type="primary" loading={creating} onClick={handleCreate}>
                  Create
                </Button>,
              ]
        }
      >
        {mintedSecret
          ? (
              <div className="flex flex-col gap-3">
                <Alert
                  type="success"
                  showIcon
                  message="Copy this client secret now — Headscale will not show it again."
                />
                <Input.Search
                  readOnly
                  value={mintedSecret}
                  enterButton={<CopyOutlined />}
                  onSearch={async () => {
                    await navigator.clipboard.writeText(mintedSecret);
                    message.success('Copied client secret');
                  }}
                />
              </div>
            )
          : (
              <div className="flex flex-col gap-3">
                <div>
                  <Text>Description (max 50 chars):</Text>
                  <Input
                    maxLength={50}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="CI / Terraform client"
                  />
                </div>
                <div>
                  <Text>Scopes:</Text>
                  <Select
                    mode="multiple"
                    className="w-full"
                    value={scopes}
                    onChange={setScopes}
                    options={OAUTH_SCOPES.map((s) => ({ label: s, value: s }))}
                  />
                </div>
                <div>
                  <Text>ACL Tags (required for devices:core / auth_keys):</Text>
                  <Select
                    mode="tags"
                    className="w-full"
                    value={tags}
                    onChange={setTags}
                    placeholder="tag:ci"
                  />
                </div>
              </div>
            )}
      </Modal>
    </div>
  );
}
