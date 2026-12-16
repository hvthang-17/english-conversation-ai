package vn.englishconversation.conversation.dto;

import java.util.List;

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
    String similarExample,
    String naturalExpressionIpa,
    String similarExampleIpa,
    List<VocabularySuggestion> vocabularySuggestions) {
  public TurnCoachResponse {
    vocabularySuggestions = vocabularySuggestions == null ? List.of() : List.copyOf(vocabularySuggestions);
  }

  public record VocabularySuggestion(String expression, String meaningVi, String ipa) {}
}
