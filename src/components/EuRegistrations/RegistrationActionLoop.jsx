import {
  Alert,
  Button,
  Collapse,
  Descriptions,
  Divider,
  Space,
  Spin,
  Tag,
  Typography,
} from 'antd';

import ActionCard from './ActionCard.jsx';
import AgentActionCard from './AgentActionCard.jsx';
import { useRegistrationActionLoop } from './useRegistrationActionLoop.js';
import {
  actionKey,
  displayFieldValue,
  formatElapsedSeconds,
  pendingFieldCount,
  useElapsedSeconds,
} from './registrationFieldHelpers.jsx';

const { Paragraph, Text } = Typography;

// GRL calls can occasionally take a while, especially right after a document
// upload or a customer field resubmit - shown wherever we're waiting on a
// mutation or a poll so the tester isn't left guessing whether it's stuck.
const CheckingNotice = ({ message, elapsedSeconds }) => (
  <Space direction="vertical" style={{ width: '100%' }}>
    <Space>
      <Spin size="small" />
      <Text type="secondary">
        {message} ({formatElapsedSeconds(elapsedSeconds)} elapsed)
      </Text>
    </Space>
    {elapsedSeconds > 20 && (
      <Text type="secondary" style={{ fontSize: 12 }}>
        This can take a minute or two while GRL processes the previous step —
        feel free to check back in a bit, this page will keep checking on its
        own.
      </Text>
    )}
  </Space>
);

const RegistrationActionLoop = ({ applicationId, jurisdiction }) => {
  const {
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
  } = useRegistrationActionLoop(applicationId, jurisdiction);

  const isCheckingPhase =
    phase === 'checking-client' ||
    phase === 'checking-agent' ||
    phase === 'checking-application';
  const checkingElapsed = useElapsedSeconds(isCheckingPhase, phase);

  if (phase === 'idle') {
    return (
      <Paragraph type="secondary">
        Select a registration application above to view its pending fields.
      </Paragraph>
    );
  }

  if (phase === 'error') {
    return (
      <Alert
        type="error"
        showIcon
        message="Something went wrong while checking for pending actions"
        description={
          <Space direction="vertical">
            <span>{error?.message}</span>
            <Button onClick={manualRecheck}>Retry</Button>
          </Space>
        }
      />
    );
  }

  const clientActive = clientActions.filter((a) => a.status !== 'COMPLETED');
  const clientCompleted = clientActions.filter((a) => a.status === 'COMPLETED');

  if (
    phase === 'checking-client' &&
    !clientActions.length &&
    !agentTasks.length
  ) {
    return (
      <CheckingNotice
        message="Checking for pending customer actions"
        elapsedSeconds={checkingElapsed}
      />
    );
  }

  if (phase === 'client-input') {
    return (
      <>
        <Tag color="processing" style={{ marginBottom: 12 }}>
          Waiting on: You (customer)
        </Tag>
        <Divider orientation="left" plain>
          Needs your attention ({clientActive.length})
        </Divider>
        <Collapse
          defaultActiveKey={[actionKey(clientActive[0], 0)]}
          items={clientActive.map((action, idx) => ({
            key: actionKey(action, idx),
            label: (
              <Space>
                <Text strong>
                  {action.name || action.taskName || action.id}
                </Text>
                {action.taskType && <Tag>{action.taskType}</Tag>}
                <Tag color="warning">
                  {pendingFieldCount(action, fieldValuesByKey)} pending
                </Tag>
              </Space>
            ),
            children: (
              <ActionCard
                action={action}
                applicationId={applicationId}
                fieldValuesByKey={fieldValuesByKey}
                onSubmitted={notifySubmitted}
              />
            ),
          }))}
        />
        {!!clientCompleted.length && (
          <>
            <Divider orientation="left" plain>
              Submitted ({clientCompleted.length})
            </Divider>
            <Collapse
              items={clientCompleted.map((action, idx) => ({
                key: actionKey(action, idx),
                label: (
                  <Space>
                    <Text strong>
                      {action.name || action.taskName || action.id}
                    </Text>
                    {action.taskType && <Tag>{action.taskType}</Tag>}
                    <Tag color="success">Complete</Tag>
                  </Space>
                ),
                children: (
                  <Descriptions size="small" column={1}>
                    {(action.fields || []).map((f) => (
                      <Descriptions.Item key={f.key} label={f.text || f.key}>
                        <Text code>{displayFieldValue(f)}</Text>{' '}
                        <Tag
                          color={
                            f.status?.toLowerCase() === 'rejected'
                              ? 'error'
                              : 'success'
                          }
                        >
                          {f.status}
                        </Tag>
                      </Descriptions.Item>
                    ))}
                  </Descriptions>
                ),
              }))}
            />
          </>
        )}
      </>
    );
  }

  if (phase === 'checking-agent' && !agentTasks.length) {
    return (
      <CheckingNotice
        message="No pending customer actions — checking for pending agent (GRL) actions"
        elapsedSeconds={checkingElapsed}
      />
    );
  }

  if (phase === 'checking-application') {
    return (
      <CheckingNotice
        message="No pending customer or agent actions — confirming with the registration itself"
        elapsedSeconds={checkingElapsed}
      />
    );
  }

  if (phase === 'agent-input') {
    return (
      <>
        <Tag color="gold" style={{ marginBottom: 12 }}>
          Waiting on: Agent (GRL)
        </Tag>
        <Divider orientation="left" plain>
          Open agent tasks ({agentTasks.length})
        </Divider>
        <Collapse
          defaultActiveKey={[actionKey(agentTasks[0], 0)]}
          items={agentTasks.map((task, idx) => ({
            key: actionKey(task, idx),
            label: (
              <Space>
                <Text strong>
                  {task.taskName || task.taskLabel || task.taskType}
                </Text>
                {task.taskType && <Tag>{task.taskType}</Tag>}
              </Space>
            ),
            children: (
              <AgentActionCard
                task={task}
                fieldValuesByKey={fieldValuesByKey}
                onSubmitted={notifySubmitted}
              />
            ),
          }))}
        />
      </>
    );
  }

  if (phase === 'settling') {
    return (
      <Space direction="vertical">
        <CheckingNotice
          message="Registration application is still open — checking again in case GRL is still generating the next step"
          elapsedSeconds={settleAttempt * 20}
        />
        <Button size="small" onClick={stopPolling}>
          Stop checking
        </Button>
      </Space>
    );
  }

  if (phase === 'complete') {
    return (
      <Alert
        type="success"
        showIcon
        message="Registration complete"
        description="No client or agent actions are pending, and the application itself no longer appears in the open registrations list."
      />
    );
  }

  if (timedOut) {
    return (
      <Alert
        type="warning"
        showIcon
        message="Still pending — this is taking longer than expected"
        description={
          <Space>
            <span>Automatic checking stopped after ~10 minutes.</span>
            <Button size="small" onClick={manualRecheck}>
              Check again
            </Button>
          </Space>
        }
      />
    );
  }

  // checking-client / checking-agent / checking-application transitioning
  // back and forth right after a submit, while we still have data from the
  // previous cycle to show.
  const fallbackMessage = {
    'checking-agent': 'Checking for pending agent (GRL) actions',
    'checking-application': 'Confirming with the registration itself',
  }[phase];

  return (
    <CheckingNotice
      message={fallbackMessage || 'Checking for pending customer actions'}
      elapsedSeconds={checkingElapsed}
    />
  );
};

export default RegistrationActionLoop;
