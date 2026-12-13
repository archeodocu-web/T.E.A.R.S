/** Apply Foundry's native current chat visibility mode to custom system messages. */
export function applyTearsChatMode(chatData) {
  const settings = game.settings?.settings;
  const hasMessageMode = settings instanceof Map ? settings.has("core.messageMode") : Boolean(settings?.["core.messageMode"]);
  if (hasMessageMode && typeof ChatMessage.applyMode === "function") {
    return ChatMessage.applyMode(chatData, game.settings.get("core", "messageMode"));
  }
  if (typeof ChatMessage.applyRollMode === "function") {
    return ChatMessage.applyRollMode(chatData, game.settings.get("core", "rollMode"));
  }
  return chatData;
}
