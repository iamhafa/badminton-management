import type { TMemberTitle, TMemberTitleSave } from '@/types/member-title.type';
import type { TitleFormValues } from '../schema/title.schema';

export const NEW_TITLE_DRAFT: TitleFormValues = {
  name: '',
  color: 'slate',
  icon: '',
  permissions: [],
};

/** Bản nháp form từ chức danh có sẵn (khi sửa). */
export function titleToDraft(title: TMemberTitle): TitleFormValues {
  return {
    name: title.name,
    color: title.color,
    icon: title.icon ?? '',
    permissions: title.title_permissions.map((p) => p.permission_key),
  };
}

/** Dựng dòng `member_titles` để lưu; `''` của ô chọn icon thành `null` tại đây. */
export function buildTitleSave(id: string, position: number, values: TitleFormValues): TMemberTitleSave {
  return {
    id,
    name: values.name.trim(),
    color: values.color,
    icon: values.icon || null,
    position,
  };
}

/** Số thành viên (trên mọi nhóm) đang giữ chức danh `titleId`. */
export function countMembersWithTitle(groups: { members: { title_id: string | null }[] }[], titleId: string): number {
  return groups.reduce((total, group) => total + group.members.filter((m) => m.title_id === titleId).length, 0);
}
