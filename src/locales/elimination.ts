export const ELIMINATION_COPY = {
  en: {
    'mode.elimination': 'Elimination',
    'mode.description.elimination': 'Last place is out every 10s. If drivers remain at the finish, crossing order decides.',
    'mode.eliminationHud': '⚠ NEXT KNOCKOUT {seconds}s · {active} DRIVERS LEFT',
    'mode.eliminationWon': 'LAST DRIVER STANDING!',
    'mode.eliminationLost': 'ELIMINATED · TRY AGAIN',
    'mode.eliminationFinish': 'FINISH LINE RESULTS',
    'mode.eliminationSummary': '{n} drivers eliminated during this race.',
    'mode.eliminationPosition': 'FINAL POSITION',
  },
  'zh-TW': {
    'mode.elimination': '最後倖存競速',
    'mode.description.elimination': '每 10 秒淘汰最後一名。若衝線時仍有多名車手，依通過終點的順序排名。',
    'mode.eliminationHud': '⚠ 下次淘汰倒數 {seconds} 秒 · 剩餘 {active} 名車手',
    'mode.eliminationWon': '最後的王者就是你！',
    'mode.eliminationLost': '已被淘汰 · 再接再厲',
    'mode.eliminationFinish': '終點排名',
    'mode.eliminationSummary': '本次比賽已淘汰 {n} 名車手。',
    'mode.eliminationPosition': '最終名次',
  },
} as const;
