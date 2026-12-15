import { useEffect, useRef, useCallback, useMemo, useState } from 'react';
import { analyticsAllowed } from '../lib/consent';
import { getDesignContext } from '../lib/designContext';
import { pushEvent, getOrCreateVisitorId } from '../lib/tracking';

const DEFAULT_STEPS = [
  "KOKARDE",
  "UDDANNELSESBÅND",
  "BRODERI",
  "BETRÆK",
  "SKYGGE",
  "FOER",
  "EKSTRABETRÆK",
  "TILBEHØR",
  "STØRRELSE"
];

/**
 * Hook to track configurator step-by-step progress, milestones (25%, 50%, 75%, 100%),
 * time spent on each page, skipped steps, user activity percentage, and exit/abandonment.
 */
export const useProgressTracking = ({
  activeStep = "KOKARDE",
  steps = DEFAULT_STEPS,
  configuratorName = 'gradcap_configurator',
  packageName,
  program,
}) => {
  const stepsKey = JSON.stringify(steps?.length ? steps : DEFAULT_STEPS);
  const effectiveSteps = useMemo(() => JSON.parse(stepsKey), [stepsKey]);
  const [consentRevision, setConsentRevision] = useState(0);
  const currentDesignRef = useRef(getDesignContext().design_id);
  const currentVisitorIdRef = useRef(getOrCreateVisitorId());
  const reachedMilestones = useRef(new Set());
  const visitedSteps = useRef(new Set());
  const stepStartTimeRef = useRef(Date.now());
  const timePerStepRef = useRef({});
  const prevStepRef = useRef(null);
  const isCompletedRef = useRef(false);

  // Helper to reset progress tracking when visitorId changes
  const resetTrackingState = useCallback((initialStep = "KOKARDE") => {
    visitedSteps.current = new Set([initialStep || "KOKARDE"]);
    reachedMilestones.current = new Set();
    stepStartTimeRef.current = Date.now();
    timePerStepRef.current = {};
    prevStepRef.current = null;
    isCompletedRef.current = false;
  }, []);

  useEffect(() => {
    const changed = event => { if (event.detail?.changed === false) return; resetTrackingState(activeStep); setConsentRevision(value => value + 1); };
    window.addEventListener('studentlife:consent_changed', changed);
    return () => window.removeEventListener('studentlife:consent_changed', changed);
  }, [activeStep, resetTrackingState]);

  // Listen for runtime visitor changes (e.g. cookie reset, new session)
  useEffect(() => {
    const handleVisitorChanged = (e) => {
      const newId = e.detail?.visitorId || getOrCreateVisitorId();
      currentVisitorIdRef.current = newId;
      resetTrackingState(activeStep);
    };

    window.addEventListener('studentlife:visitor_changed', handleVisitorChanged);
    return () => {
      window.removeEventListener('studentlife:visitor_changed', handleVisitorChanged);
    };
  }, [activeStep, resetTrackingState]);

  // Helper to get total time spent across all steps
  const getTotalTimeSpent = useCallback(() => {
    const totalRecorded = Object.values(timePerStepRef.current).reduce((a, b) => a + b, 0);
    const currentActiveSeconds = Math.max(0, Math.round((Date.now() - stepStartTimeRef.current) / 1000));
    return totalRecorded + currentActiveSeconds;
  }, []);

  // Helper to calculate which steps prior to the target step were skipped
  const getSkippedSteps = useCallback((targetStep) => {
    const stepToCheck = targetStep || activeStep;
    const targetIdx = effectiveSteps.indexOf(stepToCheck);
    if (targetIdx <= 0) return [];

    const skipped = [];
    for (let i = 0; i < targetIdx; i++) {
      const stepName = effectiveSteps[i];
      if (!visitedSteps.current.has(stepName)) {
        skipped.push(stepName);
      }
    }
    return skipped;
  }, [effectiveSteps, activeStep]);

  // Track Step Views, Time Spent, and Milestones on activeStep change
  useEffect(() => {
    if (!activeStep || !analyticsAllowed()) return;
    const designId = getDesignContext().design_id;
    if (designId !== currentDesignRef.current) { currentDesignRef.current = designId; resetTrackingState(activeStep); }

    const currentVid = getOrCreateVisitorId();
    if (currentVid !== currentVisitorIdRef.current) {
      currentVisitorIdRef.current = currentVid;
      resetTrackingState(activeStep);
    }

    // Re-renders (config load, package/consent refresh) must not log the same step again.
    if (prevStepRef.current === activeStep) return;

    const now = Date.now();
    const prevStep = prevStepRef.current;

    // 1. Record time spent on previous step
    let timeSpentOnPrev = 0;
    if (prevStep) {
      timeSpentOnPrev = Math.max(1, Math.round((now - stepStartTimeRef.current) / 1000));
      timePerStepRef.current[prevStep] = (timePerStepRef.current[prevStep] || 0) + timeSpentOnPrev;
    }

    // Reset timer for the newly active step
    stepStartTimeRef.current = now;
    prevStepRef.current = activeStep;

    const currentIndex = effectiveSteps.indexOf(activeStep);
    const stepNumber = currentIndex !== -1 ? currentIndex + 1 : 1;
    const totalSteps = effectiveSteps.length;

    // Mark current step as visited
    visitedSteps.current.add(activeStep);

    // Single percentage = visited pages / total pages (same formula everywhere)
    const percentage = Math.round((visitedSteps.current.size / totalSteps) * 100);

    const totalTime = getTotalTimeSpent();

    // 2. Track Step View Event with rich params (time spent, skipped steps, etc.)
    pushEvent('configurator_step_view', {
      step_name: activeStep,
      step_index: stepNumber,
      total_steps: totalSteps,
      all_steps: effectiveSteps,
      previous_step: prevStep || null,
      time_spent_on_previous_step: timeSpentOnPrev,
      total_time_spent: totalTime,
      visited_steps: Array.from(visitedSteps.current),
      visited_count: visitedSteps.current.size,
      percentage,
      package: packageName,
      program: program,
    }, configuratorName);

    // 3. Trigger funnel milestones (25%, 50%, 75%, 100%) — based on visited count
    const milestoneThresholds = [25, 50, 75, 100];
    milestoneThresholds.forEach((m) => {
      if (percentage >= m && !reachedMilestones.current.has(String(m))) {
        reachedMilestones.current.add(String(m));
        pushEvent('configurator_progress', {
          milestone: String(m),
          percentage,
          step_name: activeStep,
          step_index: stepNumber,
          total_steps: totalSteps,
          time_spent_on_step: timeSpentOnPrev,
          total_time_spent: totalTime,
          visited_steps: Array.from(visitedSteps.current),
          package: packageName,
          program: program,
        }, configuratorName);
      }
    });

  }, [activeStep, effectiveSteps, configuratorName, packageName, program, getSkippedSteps, getTotalTimeSpent, resetTrackingState, consentRevision]);

  // Mark configurator as 100% completed (e.g. when opening quote/checkout modal)
  const markCompleted = useCallback((extraParams = {}) => {
    if (isCompletedRef.current) return;
    isCompletedRef.current = true;
    const now = Date.now();
    const currentStep = prevStepRef.current || activeStep;
    if (currentStep) {
      const activeDuration = Math.max(1, Math.round((now - stepStartTimeRef.current) / 1000));
      timePerStepRef.current[currentStep] = (timePerStepRef.current[currentStep] || 0) + activeDuration;
    }

    const totalSteps = effectiveSteps.length || 1;
    const totalTime = Object.values(timePerStepRef.current).reduce((a, b) => a + b, 0);

    pushEvent('configurator_completed', {
      total_time_spent: totalTime,
      time_per_step: { ...timePerStepRef.current },
      visited_steps: Array.from(visitedSteps.current),
      visited_count: visitedSteps.current.size,
      total_steps: totalSteps,
      percentage: Math.round((visitedSteps.current.size / totalSteps) * 100),
      package: packageName,
      program: program,
      ...extraParams
    }, configuratorName);
  }, [activeStep, effectiveSteps, configuratorName, packageName, program]);

  // Abandonment / Exit tracking on pageleave or tab switch
  useEffect(() => {
    const handleExit = (event) => {
      if (event.persisted) return;
      if (isCompletedRef.current) return;

      const now = Date.now();
      const currentStep = prevStepRef.current || activeStep;
      let currentActiveDuration = 0;
      if (currentStep) {
        currentActiveDuration = Math.max(0, Math.round((now - stepStartTimeRef.current) / 1000));
      }

      const timeBreakdown = {
        ...timePerStepRef.current,
        [currentStep]: (timePerStepRef.current[currentStep] || 0) + currentActiveDuration,
      };

      const totalTime = Object.values(timeBreakdown).reduce((a, b) => a + b, 0);
      const totalSteps = effectiveSteps.length || 1;
      const highestMilestone = Array.from(reachedMilestones.current).pop() || '0';

      pushEvent('configurator_abandoned', {
        last_step: currentStep,
        furthest_milestone: highestMilestone,
        percentage: Math.round((visitedSteps.current.size / totalSteps) * 100),
        total_time_spent: totalTime,
        time_per_step: timeBreakdown,
        visited_steps: Array.from(visitedSteps.current),
        package: packageName,
        program: program,
      }, configuratorName);
    };

    window.addEventListener('pagehide', handleExit);

    return () => {
      window.removeEventListener('pagehide', handleExit);
    };
  }, [activeStep, effectiveSteps, configuratorName, packageName, program, getSkippedSteps]);

  return {
    markCompleted,
    getTimePerStep: () => ({ ...timePerStepRef.current }),
    getTotalTimeSpent,
    getVisitedSteps: () => Array.from(visitedSteps.current),
    getSkippedSteps,
  };
};
