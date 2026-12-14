export function getMemberProgress(user = {}, levels = []) {
  const sorted = [...levels].sort((left, right) => left.level - right.level);
  const current = user.level || null;
  const higher = sorted.filter((item) => !current || item.level > current.level);
  // 同一金额能达到多档时，后端授予其中最高等级。
  const next = higher.reduce((target, item) => {
    if (item.consumptionThreshold == null) return target;
    if (!target || item.consumptionThreshold <= target.consumptionThreshold) return item;
    return target;
  }, undefined);
  return {
    levels: sorted, current, next,
    isHighest: !!current && sorted.length > 0 && higher.length === 0,
    discount: sorted.find((item) => item.level === current?.level)?.discountPercent ?? current?.discountPercent,
  };
}

export function discountText(percent) {
  if (percent == null) return '权益信息暂不可用';
  return percent < 100 ? `会员折扣 ${percent / 10} 折` : '暂无会员折扣';
}

export function getRecoveryMessage(result) {
  switch (result?.status) {
    case 'RESTORED': {
      const points = result.addedPoint > 0 ? `新增 ${result.addedPoint} 积分` : '本次没有新增积分';
      let level = '当前等级可在会员卡查看';
      if (result.upgradedLevelName) level = `会员等级已升至「${result.upgradedLevelName}」`;
      else if (result.recoveredPoint != null) level = '保留当前会员等级';
      return `恢复成功。${points}，${level}。`;
    }
    case 'ALREADY_RESTORED': {
      const history = result.recoveredPoint == null ? '' : `上次恢复了 ${result.recoveredPoint} 积分。`;
      const level = result.upgradedLevelName
        ? `当时等级已升至「${result.upgradedLevelName}」。`
        : '当前等级可在会员卡查看。';
      return `旧资产已恢复，无需重复领取。${history}${level}本次没有新增积分。`;
    }
    case 'NOT_FOUND': return '此手机号暂未匹配到旧积分或等级。请确认授权的是原会员手机号，也可以联系客服核对导入记录。';
    default: return '恢复结果暂不可用，请稍后重试';
  }
}

export function createRecovery(state, { formal, login, epoch, submit, refresh }) {
  let lastCode;
  function present(action, title, message, rows = []) {
    Object.assign(state, { action, resultTitle: title, message, rows, resultOpen: true });
  }
  async function readAssets(owner) {
    try {
      await refresh();
      if (epoch() === owner) state.needsRefresh = false;
    } catch {
      if (epoch() === owner) state.needsRefresh = true;
    }
  }
  return {
    async recover(event) {
      if (state.busy || state.needsRefresh || state.action === 'done') return;
      if (!formal()) return login();
      const detail = event?.detail;
      if (detail?.errMsg !== 'getPhoneNumber:ok' || typeof detail.code !== 'string' || !detail.code.trim()) {
        present('retry', '尚未授权手机号', '未授权手机号，尚未开始恢复。要查询旧资产，请授权原会员手机号。');
        return;
      }
      if (detail.code === lastCode) return;
      lastCode = detail.code;
      const owner = epoch();
      state.busy = true;
      try {
        const result = await submit(detail.code);
        if (epoch() !== owner) return;
        if (!result || result.code !== 0) {
          if (result?.code === 500) {
            present('review', '恢复服务暂时不可用', '系统处理恢复请求时发生错误。请联系客服核对到账记录，并提供本次操作时间。');
          } else if (result?.code === 1004013002) {
            present('retry', '手机号验证失败', '请重新授权原会员使用的中国大陆手机号。');
          } else if ([1004013001, 1004011000].includes(result?.code)) {
            present('review', '旧资产需要核对', '这笔旧资产暂时无法领取。请联系客服核对会员记录。');
          } else if (result?.code === 1004013000) {
            present('login', '手机号与会员账号不一致', '请用原会员手机号登录，再选择同一号码恢复。');
          } else if ([401, 403, 'PHONE_AUTH_REQUIRED'].includes(result?.code)) {
            present('login', '请重新验证会员身份', result.code === 403
              ? '恢复验证未通过。请用微信手机号重新登录，并选择本账号绑定的手机号。仍有问题可联系客服。'
              : '请重新登录会员账号，再授权原会员手机号查询旧资产。');
          } else {
            present('retry', '尚未取得到账回执', '恢复结果未确认。请稍后重新授权核对，已到账的积分不会重复发放。');
          }
          return;
        }
        const data = result.data;
        const message = getRecoveryMessage(data);
        if (data?.status === 'RESTORED' || data?.status === 'ALREADY_RESTORED') {
          const repeat = data.status === 'ALREADY_RESTORED';
          const rows = [];
          if (repeat && data.recoveredPoint != null) {
            rows.push({ label: '此前已到账', value: `${data.recoveredPoint} 积分` });
          }
          rows.push({ label: '本次到账', value: data.addedPoint > 0 ? `+${data.addedPoint} 积分` : '0 积分' });
          let level = '见当前会员卡';
          if (data.upgradedLevelName) level = (repeat ? '领取时升至' : '已升至') + data.upgradedLevelName;
          else if (!repeat && data.recoveredPoint != null) level = '保留原等级';
          rows.push({ label: '会员等级', value: level });
          present('done', repeat ? '旧资产已领取' : '旧资产恢复成功', message, rows);
          await readAssets(owner);
        } else if (data?.status === 'NOT_FOUND') {
          present('noMatch', '未找到旧会员资产', message);
        } else {
          present('retry', '尚未取得到账回执', message);
        }
      } catch {
        if (epoch() === owner) {
          present('retry', '尚未取得到账回执', '暂时无法确认恢复结果，请稍后重新授权核对，或联系客服。');
        }
      } finally {
        state.busy = false;
      }
    },
    async refreshOnly() {
      if (state.busy || !state.needsRefresh || !formal()) return;
      state.busy = true;
      try { await readAssets(epoch()); } finally { state.busy = false; }
    },
  };
}
