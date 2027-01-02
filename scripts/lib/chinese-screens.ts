const CHINESE = "zh-CN";

const CHINESE_SCREENS = [
  { hash: "#/inbox", language: CHINESE, name: "chinese-inbox", text: "收件箱" },
  { hash: "#/channels/deploys", language: CHINESE, name: "chinese-channel", text: "个已关闭的话题" },
  { hash: "#/channels/general/threads/1", language: CHINESE, name: "chinese-thread", text: "Thanks, both of you." },
  { hash: "#/agents", language: CHINESE, name: "chinese-agents", text: "创建智能体" },
  { hash: "#/people/rollback", language: CHINESE, name: "chinese-profile", text: "无法连接：" },
  { hash: "#/people/github", language: CHINESE, name: "chinese-no-reply-profile", text: "只发布消息" },
  { hash: "#/settings", language: CHINESE, name: "chinese-settings", text: "发送登录链接" },
] as const;

export { CHINESE_SCREENS };
