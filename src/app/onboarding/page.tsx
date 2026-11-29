import { redirect } from 'next/navigation'
import { getPreferences } from '@/lib/db'
import OnboardingWizard from '@/components/onboarding/OnboardingWizard'

export default async function OnboardingPage() {
    const prefs = await getPreferences()
    if (prefs) redirect('/')

    return <OnboardingWizard />
}
