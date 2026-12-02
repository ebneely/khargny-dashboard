import { KeywordEditor } from '@/components/admin/analytics/keyword-editor';
import { DashboardText } from '@/components/admin/dashboard-text';
import { PageHeader } from '@/components/hallmark/list';

export default function CreateKeywordPage() { return <div className="space-y-4"><PageHeader title={<DashboardText>Create keyword</DashboardText>} /><KeywordEditor /></div>; }
