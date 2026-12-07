package vn.englishconversation.conversation.dto;

public record TurnCoachResponse(
    String messageId,
    boolean answeredQuestion,
    String relevanceFeedbackVi,
    boolean grammarOk,
    String grammarFeedbackVi,
    String correctedSentence,
    String correctedSentenceIpa,
    String vocabularyLevel,
    String levelMatchVi,
    String vocabularyTipVi,
    String naturalExpression,
    String naturalNuanceVi,
    String similarExample) {}
