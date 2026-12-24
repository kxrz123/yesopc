import React from 'react';
import {
  Calendar,
  Card,
  Button,
  Input,
  Message,
  Tag,
} from '@arco-design/web-react';
import {
  IconFile,
  IconSearch,
  IconEmpty,
} from '@arco-design/web-react/icon';
import { AdminRail } from '../AdminRail';

type FileItem = {
  id: string;
  name: string;
  timeText: string;
  sizeText: string;
  readCount: number;
  archived: boolean;
};

const tagFilters = ['YesOPC', '三创坛', '一起编', 'app开发'];
const calendarLocale = {
  formatMonth: 'YYYY 年 MM 月',
  formatYear: 'YYYY 年',
};

const mockFiles: FileItem[] = [];

export const FilesPage: React.FC = () => {
  const [files] = React.useState<FileItem[]>(mockFiles);
  const [keyword, setKeyword] = React.useState('');

  const filtered = React.useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    if (!kw) return files;
    return files.filter((f) => f.name.toLowerCase().includes(kw));
  }, [files, keyword]);

  return (
    <div className="admin-page">
      <AdminRail />

      <aside className="admin-sidebar">
        <div className="sidebar-search">
          <Input size="mini" allowClear prefix={<IconSearch />} placeholder="搜索备忘录" />
        </div>

        <div className="sidebar-calendar-wrap">
          <Calendar className="admin-mini-calendar" locale={calendarLocale} />
        </div>

        <div className="sidebar-label-block">
          <div className="sidebar-label-title">标签</div>
          <div className="sidebar-tags">
            {tagFilters.map((t) => (
              <span key={t} style={{ display: 'inline-block', marginRight: 6 }}>
                <Tag bordered={false} color="gray">
                  #{t}
                </Tag>
              </span>
            ))}
          </div>
        </div>
      </aside>

      <main className="admin-content">
        <Card className="composer-card" bordered>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 12,
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 10 }}>
              <IconFile style={{ opacity: 0.8 }} />
              附件
            </div>

            <Input
              size="mini"
              allowClear
              prefix={<IconSearch />}
              placeholder="搜索"
              value={keyword}
              onChange={(v) => setKeyword(String(v))}
              style={{ width: 220 }}
            />
          </div>

          {filtered.length === 0 ? (
            <div
              style={{
                minHeight: 420,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#9aa3af',
              }}
            >
              <IconEmpty style={{ fontSize: 40, marginBottom: 8, opacity: 0.8 }} />
              <div style={{ fontSize: 12 }}>未找到任何数据</div>
            </div>
          ) : (
            <div className="note-list">
              {filtered.map((f) => (
                <Card key={f.id} className="note-card" bordered style={{ cursor: 'pointer' }}>
                  <div className="note-head">
                    <span className="note-time">{f.timeText}</span>
                    <Tag size="small" color={f.archived ? 'blue' : 'orange'}>
                      {f.archived ? '已归档' : '正常'}
                    </Tag>
                  </div>
                  <div className="note-body">
                    <div style={{ fontWeight: 600, marginBottom: 6 }}>{f.name}</div>
                    {f.sizeText} · 阅读量 {f.readCount}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
                    <Button size="mini" type="secondary" onClick={() => Message.info('下载（mock）')}>
                      下载
                    </Button>
                    {!f.archived ? (
                      <Button size="mini" type="secondary" onClick={() => Message.info('归档（mock）')}>
                        归档
                      </Button>
                    ) : null}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </Card>
      </main>
    </div>
  );
};

