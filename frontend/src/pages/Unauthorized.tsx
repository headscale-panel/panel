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

import { HomeOutlined, LogoutOutlined, SmileOutlined } from '@ant-design/icons';
import { Button, Result, Space, Typography } from 'antd';
import { useLocation } from 'wouter';
import { useTranslation } from '@/i18n';
import { clearStoredAuthState, PANEL_LOGIN_PATH } from '@/lib/auth';
import { getDefaultRouteForUser } from '@/lib/permissions';
import { useAuthStore } from '@/lib/store';

const { Text } = Typography;

export default function Unauthorized() {
  const t = useTranslation();
  const [, setLocation] = useLocation();
  const { user } = useAuthStore();
  const defaultRoute = getDefaultRouteForUser(user);
  const canGoHome = Boolean(user && defaultRoute && defaultRoute !== '/unauthorized');

  const handleLogout = () => {
    clearStoredAuthState();
    window.location.assign(PANEL_LOGIN_PATH);
  };

  return (
    <div className="auth-page p-4">
      <Result
        icon={<SmileOutlined />}
        title={t.unauthorized.title}
        subTitle={(
          <Space direction="vertical" size={4}>
            <Text>{t.unauthorized.subtitle}</Text>
            <Text type="secondary">{t.unauthorized.description}</Text>
          </Space>
        )}
        extra={(
          <Space>
            {canGoHome && (
              <Button type="primary" icon={<HomeOutlined />} onClick={() => setLocation(defaultRoute)}>
                {t.sidebar.dashboard}
              </Button>
            )}
            <Button type={canGoHome ? 'default' : 'primary'} danger icon={<LogoutOutlined />} onClick={handleLogout}>
              {t.unauthorized.logout}
            </Button>
          </Space>
        )}
      />
    </div>
  );
}
