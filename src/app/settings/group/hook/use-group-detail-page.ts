'use client';

import { asGroup, useAppAbility, useAuth } from '@/auth';
import { toast } from '@/components/ui/toast';
import { useQueryCourts } from '@/hook/use-query-court';
import { useMutateDeleteGroup, useMutateSaveGroup, useQueryGroups } from '@/hook/use-query-group';
import { useQueryMemberTitles } from '@/hook/use-query-member-title';
import { useQueryMemberships } from '@/hook/use-query-profile';
import { useQuerySessions } from '@/hook/use-query-session';
import { confirm } from '@/stores/confirm.store';
import { ConnectionState, useConnectionStore } from '@/stores/connection.store';
import type { TGroupSave } from '@/types/group.type';
import type { TMemberTitle } from '@/types/member-title.type';
import type { TMember, TMemberDraft } from '@/types/player.type';
import { errorMessage } from '@/utils/error.util';
import { isEmpty, isNil, some } from 'lodash';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import type { GroupDraft } from '../schema/group.schema';
import type { MemberDraft } from '../schema/member.schema';
import { deleteGroupConfirmOptions } from '../utils/delete-group.util';

/** Form đang mở trên trang (mỗi lúc chỉ 1): 'group' = sửa thông tin nhóm, 'new-member' = thêm thành viên, id = sửa thành viên đó. */
type FormTarget = 'group' | 'new-member' | string | null;

/** State và thao tác của trang chi tiết 1 nhóm (`/settings/groups/[id]`). `page.tsx` chỉ lo hiển thị. */
export function useGroupDetailPage() {
  const router = useRouter();
  const { id: groupId } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const ability = useAppAbility();
  /** Có `group:manage` trên đúng nhóm này (sửa nhóm, quản lý thành viên). */
  const canManage: boolean = ability.can('update', asGroup({ id: groupId }));
  /** Liên kết tài khoản với thành viên (`members.profile_id`): cần cả `group:admin` và `role:manage`. */
  const canLinkMembers: boolean = ability.can('update', 'Member', 'profile_id');

  function canDeleteMember(member: TMember): boolean {
    return canManage && (isNil(member.profile_id) || canLinkMembers);
  }

  function canEditMemberTitle(member: TMember): boolean {
    return canManage && (canLinkMembers || member.profile_id !== user?.id);
  }

  const cloudOnline: boolean = useConnectionStore((state: ConnectionState) => state.cloudStatus === 'online');
  const { data: groups, isPending: groupsPending } = useQueryGroups();
  const { data: courts, isPending: courtsPending } = useQueryCourts();
  const { data: titles, isPending: titlesPending } = useQueryMemberTitles();
  const { data: memberships } = useQueryMemberships();
  const { data: sessions, isPending: sessionsPending } = useQuerySessions();
  const { mutateAsync: saveGroup, isPending: saving } = useMutateSaveGroup();
  const { mutateAsync: deleteGroup, isPending: deleteGroupPending } = useMutateDeleteGroup();

  const loading: boolean = groupsPending || courtsPending || titlesPending || sessionsPending;
  const group = useMemo(() => groups.find((g) => g.id === groupId), [groups, groupId]);
  const members: TMember[] = useMemo(() => group?.members ?? [], [group]);
  /**
   * Xóa được nhóm này: cần `group:admin`. Nếu nhóm có thành viên đã liên kết tài khoản thì còn cần quyền liên kết,
   * vì xóa nhóm sẽ xóa luôn các thành viên đó (DB chặn bằng trigger).
   */
  const canDelete: boolean =
    ability.can('delete', asGroup({ id: groupId })) && (!some(members, (m: TMember) => !isNil(m.profile_id)) || canLinkMembers);

  /** Khóa các menu "⋯" và nút thêm: mất kết nối, đang lưu hoặc đang xóa. */
  const disabled: boolean = !cloudOnline || saving || deleteGroupPending;

  const [formTarget, setFormTarget] = useState<FormTarget>(() => (searchParams.get('edit') === '1' ? 'group' : null));
  const editingGroup: boolean = canManage && formTarget === 'group';
  const addingMember: boolean = canManage && formTarget === 'new-member';
  const editingMemberId: string | null = !canManage || formTarget === 'group' || formTarget === 'new-member' ? null : formTarget;

  /** Lỗi lưu danh sách thành viên khi xóa (lỗi khi thêm/sửa hiện ngay dưới ô tên của form). */
  const [memberError, setMemberError] = useState<string | null>(null);

  function openForm(target: Exclude<FormTarget, null>): void {
    setMemberError(null);
    setFormTarget(target);
  }
  const openEditGroup = (): void => openForm('group');
  const openAddMember = (): void => openForm('new-member');
  const openEditMember = (id: string): void => openForm(id);
  function closeForm(): void {
    setFormTarget(null);
  }

  const titlesById = useMemo(() => new Map<string, TMemberTitle>(titles.map((t) => [t.id, t])), [titles]);

  /** Email tài khoản đăng nhập đã liên kết với từng thành viên của nhóm (khóa = `members.id`). */
  const linkedEmailByMemberId = useMemo(
    () => new Map<string, string>(memberships.filter((m) => m.group_id === groupId).map((m) => [m.member.id, m.profile.email])),
    [memberships, groupId],
  );

  /** Mô tả 1 dòng: ai đang giữ chức danh nào (theo thứ tự chức danh), VD "Trưởng nhóm: Sang · Phó nhóm: Huyền". */
  const titleHoldersSummary: string = useMemo(() => {
    const parts: string[] = titles
      .map((title) => ({ title, holders: members.filter((m) => m.title_id === title.id) }))
      .filter(({ holders }) => !isEmpty(holders))
      .map(({ title, holders }) => `${title.name}: ${holders.map((m) => m.name).join(', ')}`);
    return isEmpty(parts) ? 'Chưa gán chức danh cho ai.' : parts.join(' · ');
  }, [titles, members]);

  function duplicateNameError(name: string, exceptId?: string): string | null {
    const key = name.trim().toLowerCase();
    const dup = groups.find((g) => g.id !== exceptId && g.name.trim().toLowerCase() === key);
    return dup ? `Nhóm "${name}" đã tồn tại.` : null;
  }

  async function handleUpdate(draft: GroupDraft): Promise<string | null> {
    if (!group) return 'Không tìm thấy nhóm';
    if (!canManage) return 'Bạn không có quyền sửa nhóm này.';
    const dupError = duplicateNameError(draft.name, group.id);
    if (dupError) return dupError;
    const updated: TGroupSave = {
      ...group,
      ...draft,
      default_court_id: draft.default_court_id || null, // form dùng '' cho "chưa chọn"
    };
    try {
      await saveGroup(updated);
      closeForm();
      toast.add({ type: 'success', title: `Đã cập nhật thông tin nhóm "${draft.name}"` });
      return null;
    } catch (err) {
      return `Lưu thất bại: ${errorMessage(err)}`;
    }
  }

  async function handleDelete(): Promise<void> {
    if (!group || !canDelete) return;
    const sessionCount: number = sessions.filter((s) => s.group_id === group.id).length;
    if (!(await confirm(deleteGroupConfirmOptions(group, sessionCount)))) return;
    try {
      await deleteGroup(group.id);
      toast.add({ type: 'success', title: `Đã xóa nhóm "${group.name}"` });
      router.push('/settings/group');
    } catch (err) {
      toast.add({ type: 'error', title: `Xóa thất bại: ${errorMessage(err)}`, priority: 'high' });
    }
  }

  /**
   * Lưu toàn bộ danh sách thành viên mới (thứ tự trong mảng = thứ tự hiển thị).
   * Trả về thông báo lỗi nếu thất bại, hoặc null nếu thành công.
   */
  async function handleSaveMembers(next: TMemberDraft[]): Promise<string | null> {
    if (!group) return 'Không tìm thấy nhóm';
    if (!canManage) return 'Bạn không có quyền quản lý thành viên nhóm này.';
    const updated: TGroupSave = { ...group, members: next };
    try {
      await saveGroup(updated);
      toast.add({ type: 'success', title: 'Đã lưu danh sách thành viên' });
      return null;
    } catch (err) {
      return `Lưu thất bại: ${errorMessage(err)}`;
    }
  }

  function duplicateMemberError(name: string, exceptId?: string): string | null {
    const key = name.trim().toLowerCase();
    const dup = members.some((m) => m.id !== exceptId && m.name.trim().toLowerCase() === key);
    return dup ? `"${name}" đã có trong danh sách.` : null;
  }

  /** Thêm thành viên vào cuối danh sách. Form thêm vẫn mở sau khi thêm để nhập tiếp. */
  async function handleAddMember(values: MemberDraft): Promise<string | null> {
    const dupError = duplicateMemberError(values.name);
    if (dupError) return dupError;
    const member: TMemberDraft = {
      id: crypto.randomUUID(),
      name: values.name,
      gender: values.gender,
      title_id: values.title_id || null, // form dùng '' cho "Thành viên"
    };
    return handleSaveMembers([...members, member]);
  }

  async function handleSaveMember(id: string, values: MemberDraft): Promise<string | null> {
    const dupError = duplicateMemberError(values.name, id);
    if (dupError) return dupError;
    const next = members.map((m) => {
      if (m.id !== id) return m;
      const title_id = canEditMemberTitle(m) ? values.title_id || null : m.title_id;
      return { ...m, name: values.name, gender: values.gender, title_id };
    });
    const message = await handleSaveMembers(next);
    if (!message) closeForm();
    return message;
  }

  async function handleDeleteMember(member: TMember): Promise<void> {
    if (!canDeleteMember(member)) return;
    const ok = await confirm({
      title: `Xóa "${member.name}"?`,
      description: 'Thành viên sẽ bị xóa khỏi danh sách cố định của nhóm. Lịch sử các buổi đã lưu không bị ảnh hưởng.',
      confirmLabel: 'Xóa',
      destructive: true,
    });
    if (!ok) return;
    if (editingMemberId === member.id) closeForm();
    setMemberError(await handleSaveMembers(members.filter((m) => m.id !== member.id)));
  }

  function courtName(id: string | null): string | undefined {
    if (!id) return undefined;
    return courts.find((v) => v.id === id)?.name;
  }

  const sessionCount: number = sessions.filter((s) => s.group_id === groupId).length;

  return {
    group,
    members,
    courts,
    titles,
    titlesById,
    titleHoldersSummary,
    linkedEmailByMemberId,
    sessionCount,
    canManage,
    canDelete,
    canDeleteMember,
    canEditMemberTitle,
    cloudOnline,
    disabled,
    saving,
    loading,
    memberError,
    editingGroup,
    addingMember,
    editingMemberId,
    openEditGroup,
    openAddMember,
    openEditMember,
    closeForm,
    courtName,
    handleUpdate,
    handleDelete,
    handleAddMember,
    handleSaveMember,
    handleDeleteMember,
  };
}
