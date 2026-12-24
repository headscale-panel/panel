import type { HeadscaleAPIKey } from '@/api/panel-settings.types';
import { CopyOutlined, DeleteOutlined, KeyOutlined, PlusOutlined, ReloadOutlined, StopOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Modal, Popconfirm, Space, Table, Tag, Typography } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { hsApiKeysApi } from '@/api/panel-settings';
import { useTranslation } from '@/i18n/index';

const { Text } = Typography;

interface Props {
  message: {
    success: (msg: string) => void;
    error: (msg: string) => void;
  };
}

export function HeadscaleAPIKeysPanel({ message }: Props) {
  const t = useTranslation();
  const k = t.settingsExtra.apiKeys;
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
      message.error(err?.message || k.loadFailed);
    } finally {
      setLoading(false);
    }
  }, [k.loadFailed, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const res = await hsApiKeysApi.create({ expiration: expiration.trim() || undefined });
      setMintedKey(res?.api_key ?? '');
      message.success(k.createSuccess);
      void load();
    } catch (err: any) {
      message.error(err?.message || k.createFailed);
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
      message.success(k.expireSuccess);
      void load();
    } catch (err: any) {
      message.error(err?.message || k.expireFailed);
    }
  };

  const handleDelete = async (record: HeadscaleAPIKey) => {
    try {
      await hsApiKeysApi.delete(record.prefix, record.id);
      message.success(k.deleteSuccess);
      void load();
    } catch (err: any) {
      message.error(err?.message || k.deleteFailed);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <Text type="secondary">
          {k.subtitle}
          {' '}
          (
          <code>/api/v1/apikey</code>
          )
        </Text>
        <Space>
          <Button icon={<ReloadOutlined spin={loading} />} onClick={load} loading={loading}>
            {t.common.actions.refresh}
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
            {k.createButton}
          </Button>
        </Space>
      </div>

      <Table
        rowKey={(r) => `${r.id}-${r.prefix}`}
        loading={loading}
        dataSource={keys}
        pagination={false}
        columns={[
          { title: k.colId, dataIndex: 'id', key: 'id', width: 80 },
          {
            title: k.colPrefix,
            dataIndex: 'prefix',
            key: 'prefix',
            render: (v: string) => <Tag icon={<KeyOutlined />}>{v}</Tag>,
          },
          {
            title: k.colCreated,
            dataIndex: 'createdAt',
            key: 'createdAt',
            render: (v?: string) => (v ? new Date(v).toLocaleString() : '—'),
          },
          {
            title: k.colExpiration,
            dataIndex: 'expiration',
            key: 'expiration',
            render: (v?: string) => {
              if (!v)
                return '—';
              const expired = new Date(v).getTime() <= Date.now();
              return (
                <Space size={6}>
                  <span>{new Date(v).toLocaleString()}</span>
                  {expired && <Tag color="red">{k.expiredTag}</Tag>}
                </Space>
              );
            },
          },
          {
            title: k.colLastSeen,
            dataIndex: 'lastSeen',
            key: 'lastSeen',
            render: (v?: string) => (v ? new Date(v).toLocaleString() : '—'),
          },
          {
            title: k.colActions,
            key: 'actions',
            width: 180,
            render: (_: unknown, record: HeadscaleAPIKey) => (
              <Space>
                <Popconfirm title={k.expireConfirm} onConfirm={() => handleExpire(record)}>
                  <Button size="small" icon={<StopOutlined />}>
                    {k.expireButton}
                  </Button>
                </Popconfirm>
                <Popconfirm title={k.deleteConfirm} onConfirm={() => handleDelete(record)}>
                  <Button size="small" danger icon={<DeleteOutlined />}>
                    {t.common.actions.delete}
                  </Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />

      <Modal
        title={k.modalTitle}
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        footer={
          mintedKey
            ? [
                <Button key="close" type="primary" onClick={() => setCreateOpen(false)}>
                  {k.doneButton}
                </Button>,
              ]
            : [
                <Button key="cancel" onClick={() => setCreateOpen(false)}>
                  {t.common.actions.cancel}
                </Button>,
                <Button key="create" type="primary" loading={creating} onClick={handleCreate}>
                  {t.common.actions.create}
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
                  message={k.copyHint}
                />
                <Input.Search
                  readOnly
                  value={mintedKey}
                  enterButton={<CopyOutlined />}
                  onSearch={async () => {
                    await navigator.clipboard.writeText(mintedKey);
                    message.success(k.copiedToast);
                  }}
                />
              </div>
            )
          : (
              <div className="flex flex-col gap-2">
                <Text>{k.expirationLabel}</Text>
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
