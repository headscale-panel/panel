import type { HeadscaleOAuthClient } from '@/api/panel-settings.types';
import { CopyOutlined, DeleteOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Modal, Popconfirm, Select, Space, Table, Tag, Typography } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { hsOAuthClientsApi } from '@/api/panel-settings';
import { useTranslation } from '@/i18n/index';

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
  const t = useTranslation();
  const oc = t.settingsExtra.oauthClients;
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
      message.error(err?.message || oc.loadFailed);
    } finally {
      setLoading(false);
    }
  }, [message, oc.loadFailed]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async () => {
    if (scopes.length === 0) {
      message.error(oc.scopeRequired);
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
      message.success(oc.createSuccess);
      void load();
    } catch (err: any) {
      message.error(err?.message || oc.createFailed);
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await hsOAuthClientsApi.delete(id);
      message.success(oc.revokeSuccess);
      void load();
    } catch (err: any) {
      message.error(err?.message || oc.revokeFailed);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <Text type="secondary">
          {oc.subtitle}
          {' '}
          (
          <code>/api/headscale/v0/oauth-clients</code>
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
              setMintedSecret('');
              setDescription('');
              setScopes(['all:read']);
              setTags([]);
              setCreateOpen(true);
            }}
          >
            {oc.createButton}
          </Button>
        </Space>
      </div>

      <Table
        rowKey="id"
        loading={loading}
        dataSource={items}
        pagination={false}
        columns={[
          { title: oc.colId, dataIndex: 'id', key: 'id' },
          { title: oc.colDescription, dataIndex: 'description', key: 'description', render: (v: string) => v || '—' },
          {
            title: oc.colScopes,
            dataIndex: 'scopes',
            key: 'scopes',
            render: (list: string[]) => (
              <Space wrap size={4}>
                {(list ?? []).map((s) => <Tag key={s} color="blue">{s}</Tag>)}
              </Space>
            ),
          },
          {
            title: oc.colTags,
            dataIndex: 'tags',
            key: 'tags',
            render: (list: string[]) => (list?.length ? list.map((tg) => <Tag key={tg}>{tg}</Tag>) : '—'),
          },
          {
            title: oc.colState,
            dataIndex: 'state',
            key: 'state',
            render: (v: string) => <Tag color={v === 'valid' ? 'green' : 'red'}>{v}</Tag>,
          },
          {
            title: oc.colActions,
            key: 'actions',
            width: 110,
            render: (_: unknown, record: HeadscaleOAuthClient) => (
              <Popconfirm title={oc.revokeConfirm} onConfirm={() => handleDelete(record.id)}>
                <Button size="small" danger icon={<DeleteOutlined />}>
                  {oc.revokeButton}
                </Button>
              </Popconfirm>
            ),
          },
        ]}
      />

      <Modal
        title={oc.modalTitle}
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        footer={
          mintedSecret
            ? [
                <Button key="close" type="primary" onClick={() => setCreateOpen(false)}>
                  {oc.doneButton}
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
        {mintedSecret
          ? (
              <div className="flex flex-col gap-3">
                <Alert
                  type="success"
                  showIcon
                  message={oc.copyHint}
                />
                <Input.Search
                  readOnly
                  value={mintedSecret}
                  enterButton={<CopyOutlined />}
                  onSearch={async () => {
                    await navigator.clipboard.writeText(mintedSecret);
                    message.success(oc.copiedToast);
                  }}
                />
              </div>
            )
          : (
              <div className="flex flex-col gap-3">
                <div>
                  <Text>{oc.descriptionLabel}</Text>
                  <Input
                    maxLength={50}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={oc.descriptionPlaceholder}
                  />
                </div>
                <div>
                  <Text>{oc.scopesLabel}</Text>
                  <Select
                    mode="multiple"
                    className="w-full"
                    value={scopes}
                    onChange={setScopes}
                    options={OAUTH_SCOPES.map((s) => ({ label: s, value: s }))}
                  />
                </div>
                <div>
                  <Text>{oc.tagsLabel}</Text>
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
