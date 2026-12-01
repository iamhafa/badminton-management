'use client';

import RoleBadge, { GenderTag } from '@/components/common/RoleBadge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { confirm } from '@/stores/confirm.store';
import type { TMember, TMemberDraft } from '@/types/player.type';
import type { TRole } from '@/types/role.type';
import { errorMessage } from '@/utils/error.util';
import { cn } from 'cn';
import { LoaderCircle, Pencil, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useBoolean } from 'usehooks-ts';
import type { MemberDraft } from '../schema/member.schema';
import { SettingsGroupMemberAddForm, SettingsGroupMemberEditForm } from './SettingsGroupMemberForm';

interface SettingsGroupRosterManagerProps {
  title?: string;
  roster: TMember[];
  roles: TRole[];
  loading: boolean;
  cloudOnline: boolean;
  /** Lưu toàn bộ danh sách thành viên mới (thứ tự trong mảng = thứ tự hiển thị). */
  onSave: (members: TMemberDraft[]) => Promise<void>;
}

export default function SettingsGroupRosterManager({
  title = 'Thành viên cố định',
  roster,
  roles,
  loading,
  cloudOnline,
  onSave,
}: SettingsGroupRosterManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const { value: saving, setTrue: startSaving, setFalse: stopSaving } = useBoolean(false);
  const [error, setError] = useState<string | null>(null);

  const rolesById = useMemo(() => new Map(roles.map((r) => [r.id, r])), [roles]);
  const roleSummaries = useMemo(
    () =>
      roles
        .map((role) => ({ role, holders: roster.filter((m) => m.role_id === role.id) }))
        .filter((entry) => entry.holders.length > 0),
    [roles, roster],
  );

  const maleCount = roster.filter((m) => m.gender === 'MALE').length;
  const femaleCount = roster.length - maleCount;
  const disabled = saving || !cloudOnline;

  /** Lưu danh sách mới. Trả về thông báo lỗi nếu thất bại, hoặc null nếu thành công. */
  async function persist(next: TMemberDraft[]): Promise<string | null> {
    startSaving();
    try {
      await onSave(next);
      return null;
    } catch (err) {
      return `Lưu thất bại: ${errorMessage(err)}`;
    } finally {
      stopSaving();
    }
  }

  function isDuplicate(name: string, exceptId?: string) {
    const key = name.trim().toLowerCase();
    return roster.some((m) => m.id !== exceptId && m.name.trim().toLowerCase() === key);
  }

  async function handleAdd(values: MemberDraft): Promise<string | null> {
    if (isDuplicate(values.name)) return `"${values.name}" đã có trong danh sách.`;
    setError(null);
    const member: TMemberDraft = {
      id: crypto.randomUUID(),
      name: values.name,
      gender: values.gender,
      role_id: values.role_id || null,
    };
    return persist([...roster, member]);
  }

  function startEdit(member: TMember) {
    setEditingId(member.id);
    setError(null);
  }

  async function handleSaveEdit(id: string, values: MemberDraft): Promise<string | null> {
    const { name } = values;
    if (isDuplicate(name, id)) return `"${name}" đã có trong danh sách.`;
    const role_id = values.role_id || null;
    const next = roster.map((m) => (m.id === id ? { ...m, name, gender: values.gender, role_id } : m));
    const message = await persist(next);
    if (!message) setEditingId(null);
    return message;
  }

  async function handleDelete(member: TMember) {
    const ok = await confirm({
      title: `Xóa "${member.name}"?`,
      description: 'Thành viên sẽ bị xóa khỏi danh sách cố định của nhóm. Lịch sử các buổi đã lưu không bị ảnh hưởng.',
      confirmLabel: 'Xóa',
      destructive: true,
    });
    if (!ok) return;
    setError(await persist(roster.filter((m) => m.id !== member.id)));
  }

  return (
    <Card className="mx-auto w-full max-w-2xl">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>
          {roster.length} người · {maleCount} nam · {femaleCount} nữ
        </CardDescription>
        {saving && (
          <CardAction>
            <LoaderCircle className="size-5 animate-spin text-primary" />
          </CardAction>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
          {roleSummaries.map(({ role, holders }) => (
            <span key={role.id} className="inline-flex items-center gap-1.5">
              <RoleBadge name={role.name} color={role.color} icon={role.icon} />
              <span>{holders.map((m) => m.name).join(', ')}</span>
            </span>
          ))}
          <span className="basis-full">Bấm biểu tượng bút để đặt vai trò.</span>
        </div>

        <SettingsGroupMemberAddForm disabled={disabled} onSubmit={handleAdd} />

        {!cloudOnline && <p className="text-xs text-destructive">Chưa kết nối Cloud nên không thể chỉnh sửa.</p>}
        {error && <p className="text-xs text-destructive">{error}</p>}

        {loading ? (
          <p className="text-muted-foreground">Đang tải danh sách...</p>
        ) : roster.length === 0 ? (
          <p className="text-muted-foreground">Chưa có thành viên nào.</p>
        ) : (
          <ul className="divide-y">
            {roster.map((member, index) => {
              const memberRole = member.role_id ? rolesById.get(member.role_id) : undefined;
              return (
                <li
                  key={member.id}
                  className={cn(
                    'flex gap-2 py-2',
                    editingId === member.id ? 'items-start sm:items-center' : 'items-center flex-wrap sm:flex-nowrap',
                  )}
                >
                  <span
                    className={cn(
                      'w-6 text-right text-xs text-muted-foreground shrink-0',
                      editingId === member.id && 'pt-2 sm:pt-0',
                    )}
                  >
                    {index + 1}.
                  </span>
                  {editingId === member.id ? (
                    <SettingsGroupMemberEditForm
                      initial={{ name: member.name, gender: member.gender, role_id: member.role_id ?? '' }}
                      roles={roles}
                      disabled={disabled}
                      onSubmit={(values) => handleSaveEdit(member.id, values)}
                      onCancel={() => setEditingId(null)}
                    />
                  ) : (
                    <>
                      <span className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="truncate">{member.name}</span>
                        <RoleBadge name={memberRole?.name} color={memberRole?.color} icon={memberRole?.icon} />
                      </span>
                      <GenderTag gender={member.gender} />
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Sửa"
                        title="Sửa"
                        onClick={() => startEdit(member)}
                        disabled={disabled}
                        className="text-muted-foreground"
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Xóa"
                        title="Xóa"
                        onClick={() => handleDelete(member)}
                        disabled={disabled}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 />
                      </Button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
