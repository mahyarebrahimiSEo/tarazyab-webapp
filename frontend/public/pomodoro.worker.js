// Dedicated Web Worker for uninterrupted Pomodoro Study Timer (Doc 10)
let intervalId = null;
let remainingSeconds = 25 * 60;

self.onmessage = function (e) {
  const { type, seconds } = e.data || {};
  if (type === "START") {
    if (typeof seconds === "number") remainingSeconds = seconds;
    if (intervalId) clearInterval(intervalId);
    intervalId = setInterval(() => {
      remainingSeconds = Math.max(0, remainingSeconds - 1);
      self.postMessage({ type: "TICK", remainingSeconds });
      if (remainingSeconds <= 0) {
        clearInterval(intervalId);
        intervalId = null;
        self.postMessage({ type: "COMPLETE" });
      }
    }, 1000);
  } else if (type === "PAUSE") {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
  } else if (type === "RESET") {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    remainingSeconds = typeof seconds === "number" ? seconds : 25 * 60;
    self.postMessage({ type: "TICK", remainingSeconds });
  }
};
