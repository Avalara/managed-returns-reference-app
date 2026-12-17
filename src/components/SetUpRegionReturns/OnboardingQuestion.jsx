import { Typography, Radio, Space, Checkbox } from 'antd';
import { CustomTooltip } from '../shared';

const { Text } = Typography;

const OnboardingQuestion = ({
  allowMultiSelect,
  helpText,
  question,
  answers,
  onAnswerSelect,
  selectedAnswerIds,
  disabled = false,
}) => {
  const handleAnswerChange = (e) => {
    onAnswerSelect(e.target.value);
  };

  // Guard against undefined answers
  if (!answers || !Array.isArray(answers)) {
    return null;
  }

  return (
    <Space direction="vertical">
      <div>
        <Text>{question}</Text> {helpText && <CustomTooltip title={helpText} />}
      </div>
      {allowMultiSelect ? (
        <Checkbox.Group
          value={selectedAnswerIds ? selectedAnswerIds : []}
          disabled={disabled}
        >
          <Space direction="vertical">
            {answers.map((answer, index) => (
              <Checkbox
                key={index}
                value={answer.leadingQuestionAnswerId}
                onChange={handleAnswerChange}
                disabled={disabled}
              >
                {answer.answer}{' '}
                {answer.answerHelpText && (
                  <CustomTooltip title={answer.answerHelpText} />
                )}
              </Checkbox>
            ))}
          </Space>
        </Checkbox.Group>
      ) : (
        <Radio.Group
          onChange={handleAnswerChange}
          value={selectedAnswerIds ? selectedAnswerIds[0] : ''}
          disabled={disabled}
        >
          <Space direction="vertical">
            {answers.map((answer, index) => (
              <Radio
                key={index}
                value={answer.leadingQuestionAnswerId}
                role="radio"
                disabled={disabled}
              >
                {answer.answer}{' '}
                {answer.answerHelpText && (
                  <CustomTooltip title={answer.answerHelpText} />
                )}
              </Radio>
            ))}
          </Space>
        </Radio.Group>
      )}
    </Space>
  );
};

export default OnboardingQuestion;
