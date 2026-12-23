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

import { CopyOutlined } from '@ant-design/icons';
import { Button, Card, Input, message, Modal, Select, Space, Switch, Tabs, Tag, Typography } from 'antd';
import { useState } from 'react';
import { deviceApi } from '@/api';
import { useTranslation } from '@/i18n/index';

const { Text } = Typography;

interface AddDeviceModalProps {
  open: boolean;
  /** Headscale user id the new device will belong to. */
  ownerId: number;
  ownerName: string;
  /** Optional list of selectable identities when no fixed owner is bound. */
  identityOptions?: Array<{ id: number; name: string }>;
  canCreatePreAuthKey: boolean;
  canRegisterNode: boolean;
  onCancel: () => void;
  onSuccess: () => void;
}

export default function AddDeviceModal({
  open,
  ownerId,
  ownerName,
  identityOptions,
  canCreatePreAuthKey,
  canRegisterNode,
  onCancel,
  onSuccess,
}: AddDeviceModalProps) {
  const t = useTranslation();

  const [selectedOwnerId, setSelectedOwnerId] = useState<number>(ownerId);
  const [activeTab, setActiveTab] = useState(canCreatePreAuthKey ? 'preauth' : 'machine');
  const [reusable, setReusable] = useState(false);
  const [ephemeral, setEphemeral] = useState(false);
  const [aclTags, setAclTags] = useState<string[]>([]);
  const [tagOnly, setTagOnly] = useState(false);
  const [generatedKey, setGeneratedKey] = useState('');
  const [machineKey, setMachineKey] = useState('');
  const [registering, setRegistering] = useState(false);

  const effectiveOwnerId = ownerId > 0 ? ownerId : selectedOwnerId;

  const handleAfterOpenChange = (nextOpen: boolean) => {
    if (!nextOpen)
      return;

    setSelectedOwnerId(ownerId > 0 ? ownerId : (identityOptions?.[0]?.id ?? 0));
    setActiveTab(canCreatePreAuthKey ? 'preauth' : 'machine');
    setReusable(false);
    setEphemeral(false);
    setAclTags([]);
    setTagOnly(false);
    setGeneratedKey('');
    setMachineKey('');
  };

  const handleGenerateKey = async () => {
    const targetOwnerId = tagOnly && aclTags.length > 0 ? 0 : effectiveOwnerId;
    if (!(tagOnly && aclTags.length > 0) && targetOwnerId <= 0) {
      message.error(t.devices.selectUserFirst);
      return;
    }
    try {
      const res = await deviceApi.createPreAuthKey({
        hs_user_id: targetOwnerId,
        reusable,
        ephemeral,
        expiration: '24h',
        acl_tags: aclTags.length > 0 ? aclTags : undefined,
      });
      const key = res?.key || '';
      if (!key) {
        message.error(t.devices.keyGenerateFailed);
        return;
      }
      setGeneratedKey(key);
      message.success(t.devices.keyGenerated);
    } catch (error: any) {
      message.error(t.devices.keyGenerateFailed + (error.message ? `: ${error.message}` : ''));
    }
  };

  const handleRegisterDevice = async () => {
    if (effectiveOwnerId <= 0) {
      message.error(t.devices.selectUserFirst);
      return;
    }
    if (!machineKey.trim()) {
      message.error(t.devices.machineKeyRequired);
      return;
    }
    setRegistering(true);
    try {
      await deviceApi.register({ hs_user_id: effectiveOwnerId, key: machineKey.trim() });
      message.success(t.devices.registerNodeSuccess);
      onCancel();
      onSuccess();
    } catch (error: any) {
      message.error(t.devices.registerNodeFailed + (error.message ? `: ${error.message}` : ''));
    } finally {
      setRegistering(false);
    }
  };

  const handleCopy = async (value: string, successMsg: string) => {
    await navigator.clipboard.writeText(value);
    message.success(successMsg);
  };

  return (
    <Modal
      open={open}
      title={t.devices.addDeviceTitle}
      onCancel={onCancel}
      afterOpenChange={handleAfterOpenChange}
      footer={null}
      width={680}
    >
      <Text type="secondary" className="block mb-4">{t.devices.addDeviceDesc}</Text>
      <div className="mb-3">
        <Text className="text-13px">{t.devices.tableOwner}</Text>
        <div className="mt-1">
          {ownerId > 0
            ? (
                <Tag color="blue">{ownerName}</Tag>
              )
            : (
                <Select
                  className="w-full"
                  value={selectedOwnerId || undefined}
                  onChange={(val) => setSelectedOwnerId(val)}
                  placeholder={t.devices.selectUserFirst}
                  options={(identityOptions ?? []).map((opt) => ({
                    label: opt.name,
                    value: opt.id,
                  }))}
                />
              )}
        </div>
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'preauth',
            label: t.devices.tabPreAuth,
            disabled: !canCreatePreAuthKey,
            children: (
              <Space direction="vertical" className="w-full" size={16}>
                <div className="flex justify-between gap-4 flex-wrap">
                  <Tag.CheckableTag checked={reusable} onChange={setReusable}>
                    {t.devices.reusableKey}
                  </Tag.CheckableTag>
                  <Tag.CheckableTag checked={ephemeral} onChange={setEphemeral}>
                    {t.devices.ephemeralKey}
                  </Tag.CheckableTag>
                </div>

                <div>
                  <Text className="text-12px block mb-1">ACL Tags (v0.30, optional, e.g. tag:dev)</Text>
                  <Select
                    mode="tags"
                    className="w-full"
                    value={aclTags}
                    onChange={setAclTags}
                    placeholder="tag:dev"
                  />
                  {aclTags.length > 0 && (
                    <div className="flex items-center gap-2 mt-2">
                      <Switch size="small" checked={tagOnly} onChange={setTagOnly} />
                      <Text type="secondary" className="text-12px">Tag-only key (no user owner)</Text>
                    </div>
                  )}
                </div>

                <Button type="primary" onClick={handleGenerateKey}>
                  {t.devices.generateKey}
                </Button>

                {generatedKey && (
                  <Card size="small">
                    <Text strong>{t.devices.preAuthKey}</Text>
                    <div className="mt-2 flex gap-2 items-center flex-wrap">
                      <Text code className="break-all">{generatedKey}</Text>
                      <Button
                        size="small"
                        icon={<CopyOutlined />}
                        onClick={() => void handleCopy(generatedKey, t.devices.keyCopied)}
                      >
                        {t.devices.copyCommand}
                      </Button>
                    </div>
                    <Text type="secondary" className="block mt-2">{t.devices.keyExpireHint}</Text>
                  </Card>
                )}
              </Space>
            ),
          },
          {
            key: 'machine',
            label: t.devices.tabMachineKey,
            disabled: !canRegisterNode,
            children: (
              <Space direction="vertical" className="w-full" size={16}>
                <div>
                  <Text className="form-label">{t.devices.machineKeyLabel}</Text>
                  <Input
                    value={machineKey}
                    onChange={(e) => setMachineKey(e.target.value)}
                    placeholder={t.devices.machineKeyPlaceholder}
                  />
                  <Text type="secondary" className="text-12px">{t.devices.machineKeyHint}</Text>
                </div>
                <Button type="primary" onClick={handleRegisterDevice} loading={registering}>
                  {t.devices.registerNode}
                </Button>
              </Space>
            ),
          },
        ]}
      />
    </Modal>
  );
}
