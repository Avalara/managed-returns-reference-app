import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLazyQuery } from '@apollo/client';

import {
  vatRegistrationApplications as VAT_REGISTRATION_APPLICATIONS,
  vatRegistrationApplicationActions as VAT_REGISTRATION_APPLICATION_ACTIONS,
  vatGetOpenRegistrationAgentTasks as VAT_GET_OPEN_AGENT_TASKS,
} from '../../graphql/queries';

// Registration genuinely alternates between customer turns (fill/upload a
// field, driven by vatRegistrationApplicationActions) and agent turns
// (GRL reviews/approves/uploads something, driven by
// vatGetOpenRegistrationAgentTasks) - unpredictably, per jurisdiction. Rather
// than tracking "whose turn it is" as separate state, every cycle always
// checks the client queue first and only checks the agent queue once the
// client queue is empty - this alone reproduces the full alternation with no
// extra bookkeeping.
//
// When BOTH queues come back empty, that's not proof registration is done -
// GRL can take well over a minute (observed up to ~3 minutes for some agent
// tasks) to generate the next step, so a short "nothing showed up recently"
// timeout would risk a false "complete" while GRL is still working. Instead,
// an empty cycle re-checks the application itself via
// vatRegistrationApplications: once it's genuinely finished, the application
// disappears from that list entirely (confirmed live against a real DE
// Transfer flow) - that's the authoritative signal, not an inferred one.
const SETTLE_POLL_INTERVAL_MS = 20000;
const SETTLE_POLL_MAX_ATTEMPTS = 30; // ~10 minutes

export function useRegistrationActionLoop(applicationId, jurisdiction) {
  const [phase, setPhase] = useState('idle');
  const [error, setError] = useState(null);
  const [clientActions, setClientActions] = useState([]);
  const [agentTasks, setAgentTasks] = useState([]);
  const [settleAttempt, setSettleAttempt] = useState(0);
  const [timedOut, setTimedOut] = useState(false);

  const timerRef = useRef(null);
  const cycleIdRef = useRef(0);

  const [fetchClientActions] = useLazyQuery(
    VAT_REGISTRATION_APPLICATION_ACTIONS,
    {
      fetchPolicy: 'network-only',
    }
  );
  const [fetchAgentTasks] = useLazyQuery(VAT_GET_OPEN_AGENT_TASKS, {
    fetchPolicy: 'network-only',
  });
  const [fetchApplications] = useLazyQuery(VAT_REGISTRATION_APPLICATIONS, {
    fetchPolicy: 'network-only',
  });

  const clearTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  const runCycle = useCallback(async () => {
    if (!applicationId) return;
    const myCycleId = ++cycleIdRef.current;
    clearTimer();
    setPhase('checking-client');
    setError(null);

    let actions;
    try {
      const res = await fetchClientActions({ variables: { applicationId } });
      actions = res.data?.vatRegistrationApplicationActions || [];
    } catch (err) {
      if (myCycleId !== cycleIdRef.current) return;
      setError(err);
      setPhase('error');
      return;
    }
    if (myCycleId !== cycleIdRef.current) return;
    setClientActions(actions);
    const activeClientActions = actions.filter((a) => a.status !== 'COMPLETED');
    if (activeClientActions.length) {
      setPhase('client-input');
      return;
    }

    setPhase('checking-agent');
    let tasks;
    try {
      const res = await fetchAgentTasks();
      tasks = res.data?.vatGetOpenRegistrationAgentTasks || [];
    } catch (err) {
      if (myCycleId !== cycleIdRef.current) return;
      setError(err);
      setPhase('error');
      return;
    }
    if (myCycleId !== cycleIdRef.current) return;
    setAgentTasks(tasks);
    if (tasks.length) {
      setPhase('agent-input');
      return;
    }

    // Both queues are empty - ask the application itself whether it's
    // actually done, rather than guessing from the empty queues alone.
    setPhase('checking-application');
    let applications;
    try {
      const res = await fetchApplications({ variables: { jurisdiction } });
      applications = res.data?.vatRegistrationApplications || [];
    } catch (err) {
      if (myCycleId !== cycleIdRef.current) return;
      setError(err);
      setPhase('error');
      return;
    }
    if (myCycleId !== cycleIdRef.current) return;

    const stillOpen = applications.some((a) => a.id === applicationId);
    if (!stillOpen) {
      setPhase('complete');
      return;
    }

    // Still open - GRL just hasn't produced the next step yet. Keep polling.
    setPhase('settling');
    setSettleAttempt((prev) => {
      const next = prev + 1;
      if (next >= SETTLE_POLL_MAX_ATTEMPTS) {
        setTimedOut(true);
        return next;
      }
      timerRef.current = setTimeout(runCycle, SETTLE_POLL_INTERVAL_MS);
      return next;
    });
  }, [
    applicationId,
    jurisdiction,
    fetchClientActions,
    fetchAgentTasks,
    fetchApplications,
  ]);

  useEffect(() => {
    setSettleAttempt(0);
    setTimedOut(false);
    setError(null);
    clearTimer();
    if (applicationId) {
      runCycle();
    } else {
      setPhase('idle');
      setClientActions([]);
      setAgentTasks([]);
    }
    return clearTimer;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applicationId]);

  // Called by ActionCard/AgentActionCard right after a successful submit.
  const notifySubmitted = useCallback(() => {
    setSettleAttempt(0);
    runCycle();
  }, [runCycle]);

  const manualRecheck = useCallback(() => {
    setSettleAttempt(0);
    setTimedOut(false);
    runCycle();
  }, [runCycle]);

  const stopPolling = useCallback(() => clearTimer(), []);

  // Flattened submitted values across every client action and agent task, so
  // a showIf condition can reference a field regardless of which persona's
  // step originally set it.
  const fieldValuesByKey = useMemo(() => {
    const map = {};
    [...clientActions, ...agentTasks].forEach((entry) => {
      (entry.fields || []).forEach((field) => {
        if (field.providedValue !== undefined && field.providedValue !== null) {
          map[field.key] = field.providedValue;
        }
      });
    });
    return map;
  }, [clientActions, agentTasks]);

  return {
    phase,
    error,
    clientActions,
    agentTasks,
    fieldValuesByKey,
    settleAttempt,
    timedOut,
    notifySubmitted,
    manualRecheck,
    stopPolling,
  };
}
