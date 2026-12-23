import type { HeadscaleAPIKey } from '@/api/panel-settings.types';
import { CopyOutlined, DeleteOutlined, KeyOutlined, PlusOutlined, ReloadOutlined, StopOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Modal, Popconfirm, Space, Table, Tag, Typography } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { hsApiKeysApi } from '@/api/panel-settings';

const { Text } = Typography;

interface Props {
  message: {
    success: (msg: string) => void;
    error: (msg: string) => void;
  };
}

export function HeadscaleAPIKeysPanel({ message }: Props) {
  const [keys, setKeys] = useState<HeadscaleAPIKey[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [expiration, setExpiration] = useState('2160h');
  const [mintedKey, setMintedKey] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hsApiKeysApi.list();
      setKeys(res?.items ?? []);
    } catch (err: any) {
      message.error(err?.message || 'Failed to load Headscale API keys');
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const res = await hsApiKeysApi.create({ expiration: expiration.trim() || undefined });
      setMintedKey(res?.api_key ?? '');
      message.success('API Key created');
      void load();
    } catch (err: any) {
      message.error(err?.message || 'Failed to create API Key');
    } finally {
      setCreating(false);
    }
  };

  const handleExpire = async (record: HeadscaleAPIKey) => {
    try {
      const idNum = Number(record.id);
      await hsApiKeysApi.expire({
        id: Number.isFinite(idNum) && idNum > 0 ? idNum : undefined,
        prefix: record.prefix,
      });
      message.success('API Key expired');
      void load();
    } catch (err: any) {
      message.error(err?.message || 'Failed to expire API Key');
    }
  };

  const handleDelete = async (record: HeadscaleAPIKey) => {
    try {
      await hsApiKeysApi.delete(record.prefix, record.id);
      message.success('API Key deleted');
      void load();
    } catch (err: any) {
      message.error(err?.message || 'Failed to delete API Key');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <Text type="secondary">
          Manage Headscale server API keys (
          <code>/api/v1/apikey</code>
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
              setMintedKey('');
              setExpiration('2160h');
              setCreateOpen(true);
            }}
          >
            Create API Key
          </Button>
        </Space>
      </div>

      <Table
        rowKey={(r) => `${r.id}-${r.prefix}`}
        loading={loading}
        dataSource={keys}
        pagination={false}
        columns={[
          { title: 'ID', dataIndex: 'id', key: 'id', width: 80 },
          {
            title: 'Prefix',
            dataIndex: 'prefix',
            key: 'prefix',
            render: (v: string) => <Tag icon={<KeyOutlined />}>{v}</Tag>,
          },
          {
            title: 'Created',
            dataIndex: 'createdAt',
            key: 'createdAt',
            render: (v?: string) => (v ? new Date(v).toLocaleString() : '—'),
          },
          {
            title: 'Expiration',
            dataIndex: 'expiration',
            key: 'expiration',
            render: (v?: string) => {
              if (!v)
                return '—';
              const expired = new Date(v).getTime() <= Date.now();
              return (
                <Space size={6}>
                  <span>{new Date(v).toLocaleString()}</span>
                  {expired && <Tag color="red">Expired</Tag>}
                </Space>
              );
            },
          },
          {
            title: 'Last Seen',
            dataIndex: 'lastSeen',
            key: 'lastSeen',
            render: (v?: string) => (v ? new Date(v).toLocaleString() : '—'),
          },
          {
            title: 'Actions',
            key: 'actions',
            width: 180,
            render: (_: unknown, record: HeadscaleAPIKey) => (
              <Space>
                <Popconfirm title="Expire this API key?" onConfirm={() => handleExpire(record)}>
                  <Button size="small" icon={<StopOutlined />}>
                    Expire
                  </Button>
                </Popconfirm>
                <Popconfirm title="Delete this API key?" onConfirm={() => handleDelete(record)}>
                  <Button size="small" danger icon={<DeleteOutlined />}>
                    Delete
                  </Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />

      <Modal
        title="Create Headscale API Key"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        footer={
          mintedKey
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
        {mintedKey
          ? (
              <div className="flex flex-col gap-3">
                <Alert
                  type="success"
                  showIcon
                  message="Copy this API key now — Headscale will not show it again."
                />
                <Input.Search
                  readOnly
                  value={mintedKey}
                  enterButton={<CopyOutlined />}
                  onSearch={async () => {
                    await navigator.clipboard.writeText(mintedKey);
                    message.success('Copied API key');
                  }}
                />
              </div>
            )
          : (
              <div className="flex flex-col gap-2">
                <Text>Expiration duration (e.g. 24h, 720h, 2160h) or RFC3339 timestamp:</Text>
                <Input
                  value={expiration}
                  onChange={(e) => setExpiration(e.target.value)}
                  placeholder="2160h"
                />
              </div>
            )}
      </Modal>
    </div>
  );
}
