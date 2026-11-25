async page => {
  const prompt = '请从空白开始完成以下双路分光搭建与研究任务，并实际调用已有搭建和科研计算工具。\n\n某光学实验需要将一束激光分成两路，分别供两个实验位置使用。\n搭建要求：使用12 mW、532 nm的平行激光，光束半径3 mm，发散半角0，光线数量201。使用一块普通分光镜和一块平面反射镜，直径均为40 mm。一路透射后直达观察屏；另一路先被分光镜反射，再经平面反射镜折转，到达另一个观察屏。两个观察屏直径均为60 mm，分别命名“透射路”和“反射路”。自行确定器件位置和朝向，使两路光都完整落在各自屏上。\n\n研究要求：只改变分光镜透过率，依次计算20%、35%、50%、65%、80%五个设置，其余参数保持不变。记录每个透过率下的透射路功率、反射路功率及是否同时满足要求，并回答：在这五个设置中，哪些能同时满足“透射路功率不少于7 mW、反射路功率不少于3 mW”？透过率变化时，两路功率有什么规律？\n\n完成时保留搭建好的装置、完整五组数据和上述两个问题的简短结论，供我查看和导出。请完成真实搭建、核验和计算，不要只给文字方案。';
  await page.evaluate(() => {
    window.formalRunTiming = {inputStartedAt: new Date().toISOString(), inputStartedMs: Date.now(), sawRunning: false};
    const observer = new MutationObserver(() => {
      const running = [...document.querySelectorAll('button')].some(b => b.textContent.trim() === '停止');
      if (running) window.formalRunTiming.sawRunning = true;
      if (window.formalRunTiming.sawRunning && !running && !window.formalRunTiming.replyFinishedAt) {
        window.formalRunTiming.replyFinishedAt = new Date().toISOString();
        window.formalRunTiming.replyFinishedMs = Date.now();
        observer.disconnect();
      }
    });
    observer.observe(document.body, {subtree: true, childList: true, characterData: true});
  });
  await page.getByRole('textbox', {name: '研究问题', exact: true}).fill(prompt);
  await page.evaluate(() => { window.formalRunTiming.submittedAt = new Date().toISOString(); window.formalRunTiming.submittedMs = Date.now(); });
  await page.getByRole('button', {name: '发送', exact: true}).click();
  return await page.evaluate(() => window.formalRunTiming);
}
