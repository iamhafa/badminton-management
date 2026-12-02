import { GroupDraft } from '../schema/group.schema';
import { MemberDraft } from '../schema/member.schema';

export const NEW_GROUP_DRAFT: GroupDraft = {
  name: '',
  female_cap: 50000,
  default_court_id: '',
};

export const EMPTY_MEMBER: MemberDraft = {
  name: '',
  gender: 'MALE',
  title_id: '',
};
