import { Bell, FileText, Lock, Sparkles, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { AnnualPlanExecutionSection } from './components/AnnualPlanExecutionSection';
import { AnnualPlanView } from './components/AnnualPlanView';
import { CascadingStandardSheet } from './components/CascadingStandardSheet';
import { InfoPortalView } from './components/InfoPortalView';
import { OverviewView } from './components/OverviewView';
import { RegistrationView } from './components/RegistrationView';
import { ReportView } from './components/ReportView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { TopBar, TopBarNotificationItem } from './components/TopBar';
import { useCrrsaStore } from './hooks/useCrrsaStore';
import { ActiveTab, SpecialistId, UserRole } from './types/crrsa';
import {
  DisplayThemeId,
  applyDisplayTheme,
  getSavedDisplayTheme,
} from './utils/displayThemes';
import { ETHIOPIAN_CALENDAR_MONTHS, getTodayEthiopian } from './utils/ethiopianCalendar';
import { getHolidayForDate, getSpecialistLeaveForDate } from './utils/ethiopianHolidays';

export default function App() {
  const store = useCrrsaStore();
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickSpecialistId, setQuickSpecialistId] = useState<SpecialistId>('b1');
  const [displayTheme, setDisplayTheme] = useState<DisplayThemeId>(() => getSavedDisplayTheme());

  // Password Protection Gate state (all tabs except overview require password)
  const [sessionAuthenticated, setSessionAuthenticated] = useState(false);
  const [gatePasswordInput, setGatePasswordInput] = useState('');
  const [gateError, setGateError] = useState(false);

  useEffect(() => {
    applyDisplayTheme(displayTheme);
  }, [displayTheme]);

  // Reset authentication when role or specialist changes
  useEffect(() => {
    setSessionAuthenticated(false);
    setGatePasswordInput('');
    setGateError(false);
  }, [store.activeRole, store.activeSpecialistId]);

  const activeSpecialistProfile =
    store.specialists.find((s) => s.id === store.activeSpecialistId) ?? store.specialists[0];

  const handleVerifyGatePassword = (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (store.activeRole === 'team_leader') {
      const cleanLeaderPin = (store.officeSettings.leaderPin ?? '').trim();
      if (!cleanLeaderPin || gatePasswordInput.trim() === cleanLeaderPin) {
        setSessionAuthenticated(true);
        setGateError(false);
      } else {
        setGateError(true);
      }
    } else {
      const cleanSpPwd = (activeSpecialistProfile?.password ?? '').trim();
      if (!cleanSpPwd || gatePasswordInput.trim() === cleanSpPwd) {
        setSessionAuthenticated(true);
        setGateError(false);
      } else {
        setGateError(true);
      }
    }
  };

  const safeQuickSpecialistId = store.specialists.some(
    (s) => s.id === quickSpecialistId
  )
    ? quickSpecialistId
    : store.specialists[0]?.id ?? 'b1';

  const todayRawEth = getTodayEthiopian();
  const isFirstDayOfMonth = todayRawEth.day === 1;
  const currentEthMonthName =
    ETHIOPIAN_CALENDAR_MONTHS.find((m) => m.number === todayRawEth.month)?.name ?? '';
  const currentUserKey =
    store.activeRole === 'team_leader'
      ? 'team_leader'
      : `specialist_${store.activeSpecialistId}`;
  const monthlyReportNotifKey = `${currentUserKey}_${todayRawEth.year}_${todayRawEth.month}`;
  const isMonthlyReportNotifDismissed = Boolean(
    store.dismissedReportNotifications[monthlyReportNotifKey]
  );

  const todayHoliday = getHolidayForDate(
    todayRawEth,
    store.customHolidays,
    store.disabledHolidayIds
  );
  const activeSpecialistLeaveToday =
    store.activeRole === 'specialist'
      ? getSpecialistLeaveForDate(
          store.specialistLeaves,
          store.activeSpecialistId,
          todayRawEth
        )
      : null;

  const topBarNotifications: TopBarNotificationItem[] = [];
  if (isFirstDayOfMonth) {
    topBarNotifications.push({
      id: `month_start_${monthlyReportNotifKey}`,
      title: 'ሪፖርት አርግ የወሩን ስራ',
      message: `ዛሬ ${currentEthMonthName} 1 ቀን ${todayRawEth.year} ዓ.ም (የወሩ መጀመሪያ ቀን) ነው — የወሩን የስራ ክንውን ሪፖርት አዘጋጅተው ያስገቡ።`,
      tone: 'amber',
      actionLabel: 'ወደ ሪፖርት ገጽ ሂድ',
      onAction: () => setActiveTab('report'),
      onDismiss: !isMonthlyReportNotifDismissed
        ? () => store.dismissMonthlyReportNotification(monthlyReportNotifKey)
        : undefined,
    });
  }
  if (store.officeSettings.lastRolloverNotice) {
    const { fromYear, toYear } = store.officeSettings.lastRolloverNotice;
    topBarNotifications.push({
      id: `rollover_${fromYear}_${toYear}`,
      title: `ወደ ${toYear} በጀት ዓመት ተዘዋውሯል`,
      message: `የ${fromYear} በጀት ዓመት በማለቁ ሲስተሙ የ${fromYear} መረጃዎችን አስቀምጦ በራሱ ወደ ${toYear} በጀት ዓመት ተሸጋግሯል።`,
      tone: 'info',
      onDismiss: store.dismissRolloverNotice,
    });
  }
  if (todayHoliday) {
    topBarNotifications.push({
      id: `holiday_${todayRawEth.year}_${todayRawEth.month}_${todayRawEth.day}`,
      title: `የበአል ቀን — ${todayHoliday.name}`,
      message: 'ዛሬ የበአል ቀን ስለሆነ ስራ የለም፤ ሲስተሙ በራሱ የበአል ቀን ብሎ ያልፋል እና የሳምንት ጥቅል ስታንዳርድ ላይ አያካትተውም።',
      tone: 'rose',
    });
  }
  if (activeSpecialistLeaveToday) {
    topBarNotifications.push({
      id: `leave_${activeSpecialistLeaveToday.id}`,
      title: 'ፍቃድ ላይ ነዎት',
      message: `ዛሬ ፍቃድ ላይ ስለሆኑ (${activeSpecialistLeaveToday.reason}) ሲስተሙ የስታንዳርድ ምዝገባዎን በራሱ «ፍቃድ ላይ» ብሎ ያልፋል።`,
      tone: 'amber',
    });
  }

  const handleQuickRegister = () => {
    if (store.activeRole === 'specialist') {
      setActiveTab('register');
    }
  };

  const handleSwitchSession = (role: UserRole, specialistId?: SpecialistId) => {
    store.setActiveSession(role, specialistId);
    if (role === 'specialist' && activeTab === 'settings') {
      setActiveTab('overview');
    }
  };

  return (
    <div className="min-h-screen flex print:block bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        fiscalYear={store.officeSettings.fiscalYear}
        activeRole={store.activeRole}
        activeSpecialistId={store.activeSpecialistId}
        specialists={store.specialists}
        teamLeaderName={store.officeSettings.teamLeaderName ?? ''}
        leaderPin={store.officeSettings.leaderPin}
        onSwitchSession={handleSwitchSession}
        onUpdateSpecialistPassword={(id, newPassword) =>
          store.updateSpecialist(id, { password: newPassword })
        }
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 print:block">
        <TopBar
          activeTab={activeTab}
          activeRole={store.activeRole}
          fiscalYear={store.officeSettings.fiscalYear}
          displayTheme={displayTheme}
          onChangeDisplayTheme={setDisplayTheme}
          notifications={topBarNotifications}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onQuickRegister={handleQuickRegister}
          onOpenInfoPortal={() => setActiveTab('info-portal')}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto print:p-0 print:max-w-none space-y-5">
          {/* Monthly 1st-day automatic report notification for ALL users */}
          {isFirstDayOfMonth && !isMonthlyReportNotifDismissed && (
            <div
              role="alert"
              className="no-print rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs"
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-extrabold text-amber-950">
                    ሪፖርት አርግ የወሩን ስራ
                  </div>
                  <p className="text-xs text-amber-900">
                    ዛሬ {currentEthMonthName} 1 ቀን {todayRawEth.year} ዓ.ም (የወሩ መጀመሪያ ቀን) ነው — ሁሉም ባለሙያዎችና የኩነት ቡድን የወሩን ስራ ሪፖርት ያዘጋጁ።
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                <button
                  type="button"
                  onClick={() => setActiveTab('report')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0E3A53] text-white text-xs font-semibold hover:bg-[#09293b] transition-colors whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>ወደ ሪፖርት ሂድ</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    store.dismissMonthlyReportNotification(monthlyReportNotifKey)
                  }
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-amber-300 bg-white text-amber-900 text-xs font-medium hover:bg-amber-100/60 whitespace-nowrap"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>አይቻለሁ</span>
                </button>
              </div>
            </div>
          )}

          {/* Automatic Fiscal Year Rollover Notice */}
          {store.officeSettings.lastRolloverNotice && (
            <div
              role="status"
              className="no-print rounded-xl border border-sky-300 bg-sky-50 px-4 py-3 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#0E3A53] text-white flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="text-xs text-slate-800 space-y-0.5">
                  <div className="font-bold text-[#0E3A53]">
                    ሲስተሙ በራሱ ወደ {store.officeSettings.lastRolloverNotice.toYear} በጀት ዓመት ተዘዋውሯል
                  </div>
                  <p>
                    የ{store.officeSettings.lastRolloverNotice.fromYear} በጀት ዓመት በማለቁ የዓመቱ መረጃዎች በአርካይቭ ተቀምጠው ሲስተሙ ወደ {store.officeSettings.lastRolloverNotice.toYear} በጀት ዓመት ተሸጋግሯል።
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={store.dismissRolloverNotice}
                className="self-end sm:self-auto px-3 py-1.5 rounded-lg border border-sky-300 bg-white text-xs font-medium text-slate-700 hover:bg-sky-100/50 whitespace-nowrap"
              >
                ዝጋ
              </button>
            </div>
          )}

          {activeTab === 'overview' ? (
            <OverviewView
              activeRole={store.activeRole}
              activeSpecialistId={store.activeSpecialistId}
              officeSettings={store.officeSettings}
              specialists={store.specialists}
              records={store.records}
              dataIntakeRecords={store.dataIntakeRecords}
              dataIntakeMonthlyPlan={store.dataIntakeMonthlyPlan}
              annualEvents={store.annualEvents}
              annualCerts={store.annualCerts}
              monthlyEvents={store.monthlyEvents}
              monthlyCerts={store.monthlyCerts}
              specialistLeaves={store.specialistLeaves}
              customHolidays={store.customHolidays}
              disabledHolidayIds={store.disabledHolidayIds}
              onNavigate={setActiveTab}
              onQuickSelectSpecialist={(id) => setQuickSpecialistId(id)}
            />
          ) : !sessionAuthenticated ? (
            <div className="max-w-md mx-auto my-12 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden p-6 sm:p-8 space-y-6 text-center">
              <div className="w-16 h-16 rounded-2xl bg-[#0E3A53]/10 text-[#0E3A53] flex items-center justify-center mx-auto">
                <Lock className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h2 className="text-lg font-extrabold text-[#0E3A53]">
                  የይለፍ ቁጥር (Password) ማረጋገጫ ያስፈልጋል
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  ከአጠቃላይ እይታ ውጪ ያሉ ገጾችን ለማየት እና ለመጠቀም እባክዎ የ{store.activeRole === 'team_leader' ? 'ቡድን መሪውን (Admin PIN)' : `የፈጻሚውን (${activeSpecialistProfile?.codeLabel ?? 'ባለሙያ'}) ፓስወርድ`} ያስገቡ።
                </p>
              </div>

              <form onSubmit={handleVerifyGatePassword} className="space-y-4">
                <div className="text-left">
                  <label
                    htmlFor="gate-pwd-input"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    የይለፍ ቁጥር / ፓስወርድ
                  </label>
                  <input
                    id="gate-pwd-input"
                    type="password"
                    autoFocus
                    value={gatePasswordInput}
                    onChange={(e) => {
                      setGatePasswordInput(e.target.value);
                      setGateError(false);
                    }}
                    placeholder="ፓስወርድ እዚህ ያስገቡ..."
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-mono text-slate-900 focus:border-[#0E3A53] focus:bg-white focus:outline-none"
                  />
                </div>

                {gateError && (
                  <div
                    role="alert"
                    className="px-3.5 py-2 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700"
                  >
                    ያስገቡት የይለፍ ቁጥር ትክክል አይደለም። እባክዎ በድጋሚ ይሞክሩ።
                  </div>
                )}

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('overview')}
                    className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors"
                  >
                    ወደ አጠቃላይ እይታ ተመለስ
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#0E3A53] text-white text-xs font-semibold hover:bg-[#09293b] transition-colors shadow-sm"
                  >
                    ግባ እና ክፈት
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <>
              {activeTab === 'annual-plan' && (
                <AnnualPlanView
                  activeRole={store.activeRole}
                  activeSpecialistId={store.activeSpecialistId}
                  officeSettings={store.officeSettings}
                  specialists={store.specialists}
                  records={store.records}
                  dataIntakeRecords={store.dataIntakeRecords}
                  dataIntakeMonthlyPlan={store.dataIntakeMonthlyPlan}
                  annualEvents={store.annualEvents}
                  annualCerts={store.annualCerts}
                  monthlyEvents={store.monthlyEvents}
                  monthlyCerts={store.monthlyCerts}
                  onConfirmAnnualPlan={store.confirmAnnualPlan}
                  onResetToDefaults={store.resetPlansToOfficialDefaults}
                  onUpdateMonthlyEventTarget={store.updateMonthlyEventTarget}
                  onUpdateMonthlyCertTarget={store.updateMonthlyCertTarget}
                  onUpdateDataIntakeMonthlyPlanCell={store.updateDataIntakeMonthlyPlanCell}
                />
              )}

              {activeTab === 'plan-execution' && (
                <AnnualPlanExecutionSection
                  activeRole={store.activeRole}
                  activeSpecialistId={store.activeSpecialistId}
                  fiscalYear={store.officeSettings.fiscalYear}
                  officeSettings={store.officeSettings}
                  specialists={store.specialists}
                  records={store.records}
                  dataIntakeRecords={store.dataIntakeRecords}
                  dataIntakeMonthlyPlan={store.dataIntakeMonthlyPlan}
                  annualEvents={store.annualEvents}
                  annualCerts={store.annualCerts}
                  monthlyEvents={store.monthlyEvents}
                  monthlyCerts={store.monthlyCerts}
                  alwaysOpen
                  stickyHeader
                  onNavigateRegister={() => setActiveTab('register')}
                />
              )}

              {activeTab === 'register' && (
                <RegistrationView
                  activeRole={store.activeRole}
                  activeSpecialistId={store.activeSpecialistId}
                  fiscalYear={store.officeSettings.fiscalYear}
                  officeName={store.officeSettings.officeName}
                  teamLeaderName={store.officeSettings.teamLeaderName}
                  specialists={store.specialists}
                  records={store.records}
                  dataIntakeMonthlyPlan={store.dataIntakeMonthlyPlan}
                  monthlyEvents={store.monthlyEvents}
                  monthlyCerts={store.monthlyCerts}
                  specialistLeaves={store.specialistLeaves}
                  customHolidays={store.customHolidays}
                  disabledHolidayIds={store.disabledHolidayIds}
                  initialSpecialistId={safeQuickSpecialistId}
                  onAddRecord={(input) => {
                    if (store.activeRole === 'specialist') {
                      store.addRecord(input);
                    }
                  }}
                  onUpdateRecord={(id, patch) => {
                    if (store.activeRole === 'specialist') {
                      store.updateRecord(id, patch);
                    }
                  }}
                  onDeleteRecord={(id) => {
                    if (store.activeRole === 'specialist') {
                      store.deleteRecord(id);
                    }
                  }}
                />
              )}

              {activeTab === 'cascading' && (
                <CascadingStandardSheet
                  activeRole={store.activeRole}
                  activeSpecialistId={store.activeSpecialistId}
                  officeSettings={store.officeSettings}
                  specialists={store.specialists}
                  records={store.records}
                  dataIntakeRecords={store.dataIntakeRecords}
                  dataIntakeMonthlyPlan={store.dataIntakeMonthlyPlan}
                  annualEvents={store.annualEvents}
                  annualCerts={store.annualCerts}
                  monthlyEvents={store.monthlyEvents}
                  monthlyCerts={store.monthlyCerts}
                  standardOverrides={store.standardOverrides}
                  initialSpecialistScope={safeQuickSpecialistId}
                  onUpdateStandardMeta={store.updateStandardRowMeta}
                  onUpdateSpecialistName={(id, fullName) =>
                    store.updateSpecialist(id, { fullName })
                  }
                />
              )}

              {activeTab === 'report' && (
                <ReportView
                  activeRole={store.activeRole}
                  activeSpecialistId={store.activeSpecialistId}
                  officeSettings={store.officeSettings}
                  specialists={store.specialists}
                  records={store.records}
                  dataIntakeRecords={store.dataIntakeRecords}
                  dataIntakeMonthlyPlan={store.dataIntakeMonthlyPlan}
                  annualEvents={store.annualEvents}
                  annualCerts={store.annualCerts}
                  monthlyEvents={store.monthlyEvents}
                  monthlyCerts={store.monthlyCerts}
                />
              )}

              {activeTab === 'info-portal' && (
                <InfoPortalView
                  activeRole={store.activeRole}
                  activeSpecialistId={store.activeSpecialistId}
                  specialists={store.specialists}
                  officeSettings={store.officeSettings}
                />
              )}

              {activeTab === 'settings' && store.activeRole === 'team_leader' && (
                <SettingsView
                  officeSettings={store.officeSettings}
                  specialists={store.specialists}
                  records={store.records}
                  specialistLeaves={store.specialistLeaves}
                  customHolidays={store.customHolidays}
                  disabledHolidayIds={store.disabledHolidayIds}
                  archivedFiscalYears={store.archivedFiscalYears}
                  onUpdateOfficeSettings={store.updateOfficeSettings}
                  onAddSpecialist={store.addSpecialist}
                  onUpdateSpecialist={store.updateSpecialist}
                  onRemoveSpecialist={store.removeSpecialist}
                  onAddSpecialistLeave={store.addSpecialistLeave}
                  onRemoveSpecialistLeave={store.removeSpecialistLeave}
                  onAddCustomHoliday={store.addCustomHoliday}
                  onRemoveCustomHoliday={store.removeCustomHoliday}
                  onToggleHolidayEnabled={store.toggleHolidayEnabled}
                  onImportJson={store.importStateJson}
                  onResetAll={store.resetAllData}
                  displayTheme={displayTheme}
                  onChangeDisplayTheme={setDisplayTheme}
                  fullStateForBackup={{
                    officeSettings: store.officeSettings,
                    specialists: store.specialists,
                    records: store.records,
                    dataIntakeRecords: store.dataIntakeRecords,
                    dataIntakeMonthlyPlan: store.dataIntakeMonthlyPlan,
                    annualEvents: store.annualEvents,
                    annualCerts: store.annualCerts,
                    monthlyEvents: store.monthlyEvents,
                    monthlyCerts: store.monthlyCerts,
                    standardOverrides: store.standardOverrides,
                    specialistLeaves: store.specialistLeaves,
                    customHolidays: store.customHolidays,
                    disabledHolidayIds: store.disabledHolidayIds,
                    archivedFiscalYears: store.archivedFiscalYears,
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
