// 在独立进程中运行已打包的应用，使用单连接的 SQLite 内存库。
const { chromium } = require('playwright')
const { spawn } = require('node:child_process')
const assert = require('node:assert/strict')
const path = require('node:path')
const { once } = require('node:events')

async function run() {
  const server = spawn('java', ['-jar', 'backend/target/backend-0.0.1-SNAPSHOT.jar',
    '--server.port=0', '--spring.datasource.url=jdbc:sqlite::memory:'],
    { cwd: path.resolve(__dirname, '..'), windowsHide: true })
  let browser, page
  try {
    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('启动超时')), 45000)
      server.on('error', reject)
      server.on('exit', code => { clearTimeout(timer); reject(Error('服务退出 ' + code)) })
      server.stderr.pipe(process.stderr)
      server.stdout.on('data', chunk => {
        const m = String(chunk).match(/Tomcat started on port (\d+)/)
        if (m) { clearTimeout(timer); resolve(m[1]) }
        if (String(chunk).includes('ERROR')) console.error(String(chunk))
      })
    })
    browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
    page = await browser.newPage()
    page.setDefaultTimeout(6000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('response', r => { if (!r.ok()) errors.push([r.status(),r.url()]) })
    const click = name => page.getByRole('button', { name, exact: true }).click()
    const fill = async data => {
      for (const [k,v] of Object.entries(data)) await page.fill('dialog [name='+k+']', String(v))
    }
    const submit = async name => {
      await click(name)
      await page.locator('dialog').waitFor({state:'detached'})
    }
    const topicRow = page.locator('.topics .editing')
    const fillTopic = async data => {
      assert.equal(await page.locator('dialog').count(),0)
      for (const [key,value] of Object.entries(data))
        await topicRow.locator(`[name=${key}]`).fill(String(value))
    }
    const saveTopic = async () => {
      await click('保存知识点')
      await topicRow.waitFor({state:'detached'})
    }
    await page.goto('http://127.0.0.1:'+port)
    const rows = [
      ['数据结构',42,'图论',180,18],
      ['计算机网络',55,'子网划分',60,5],
      ['数据库',75,'SQL 查询',240,30],
    ]
    for (let i=2;i>=0;i--) {
      await click('新增考试')
      await fill({name:rows[i][0],examDate:'2027-01-'+(11+i*2),credits:4-i/2,finalWeightPercent:[60,70,50][i]})
      await submit('保存考试')
    }
    assert.deepEqual(await page.locator('tbody tr td:nth-child(2)').allTextContents(),rows.map(r=>r[0]))
    await page.getByLabel('全选').check()
    await click('开始规划')
    for (const [i,[course,score,name,minutes,gain]] of rows.entries()) {
      await click(course)
      assert.equal(await page.getByLabel(/平时估分/).inputValue(),'75')
      await page.getByLabel(/平时估分/).fill(String([70,65,80][i]))
      await page.getByLabel(/当前卷面估分/).fill(String(score))
      await click('添加知识点')
      await fillTopic({name,minutes,gain})
      await saveTopic()
    }
    await click('添加知识点')
    await fillTopic({name:'SQL 查询',minutes:10,gain:2})
    await click('保存知识点')
    assert.match(await page.innerText('.topics [role=alert]'),/同名/)
    await page.keyboard.press('Escape')
    await click('编辑SQL 查询')
    await fillTopic({minutes:0})
    await click('保存知识点')
    assert.match(await page.innerText('.topics [role=alert]'),/正整数/)
    await fillTopic({minutes:241})
    await page.keyboard.press('Enter')
    await topicRow.waitFor({state:'detached'})
    assert.match(await page.innerText('.bottom'),/481/)
    await click('编辑SQL 查询')
    await fillTopic({minutes:240})
    await saveTopic()
    await click('设置时间与目标')
    for (const [goal,time,gain,credits,ids] of [
      ['A',240,55.45,10.5,[1,2]],['B',240,55.45,10.5,[1,2]],['B',0,0,3,[]],
      ['B',30,7.2,3,[1]],['B',480,92.95,10.5,[1,2,3]],
      ['A',180,43.2,7,[1]],['B',180,41.05,10.5,[1,2]]
    ]) {
      await page.getByLabel(/时间预算/).fill(String(time))
      await page.locator('.choice').nth(goal==='A'?0:1).click()
      const response = page.waitForResponse(r=>r.url().endsWith('/plans/calculate'))
      await page.locator('.bottom .primary').click()
      const result = await (await response).json()
      assert.deepEqual([result.weightedGain,result.earnedCredits,result.recommendedTopicIds],[gain,credits,ids])
      assert.equal(result.usedMinutes+result.remainingMinutes,time)
      assert.equal(result.totalMinutes,480)
      assert.deepEqual(result.allocations.map(a=>a.topicId),ids)
      assert.equal(result.allocations.reduce((sum,a)=>sum+a.minutes,0),result.usedMinutes)
      assert.deepEqual(result.deferredTopicIds,[1,2,3].filter(id=>!ids.includes(id)))
      await page.locator('.stats').waitFor()
      if (time===30) {
        assert.match(await page.innerText('#output'),/部分复习/)
        assert.match(await page.innerText('#output'),/30\s*\/\s*180 分钟/)
      }
      assert.ok((await page.innerText('.stats')).includes('加权收益 '+gain))
      console.log(goal,time,gain,credits,'OK')
      await click('调整并重算')
    }
    await page.reload()
    await click('查看方案')
    assert.equal(await page.getByLabel(/时间预算/).inputValue(),'180')
    assert.match(await page.innerText('.choice.on'),/获得学分最大化/)
    await click('生成复习方案')
    await page.locator('.stats').waitFor()
    assert.match(await page.innerText('.stats'),/新增 7.5 学分/)
    await click('考试清单')
    await page.getByLabel('选择数据库').uncheck()
    await click('查看方案')
    await page.getByLabel(/时间预算/).fill('240')
    await page.locator('.choice').first().click()
    async function verifySubset(expected) {
      const response = page.waitForResponse(r=>r.url().endsWith('/plans/calculate'))
      await page.locator('.bottom .primary').click()
      const {totalGain,passedCount,examCount,recommendedTopicIds,deferredTopicIds,remainingMinutes} =
        await (await response).json()
      assert.deepEqual([totalGain,passedCount,examCount,recommendedTopicIds,deferredTopicIds,remainingMinutes],expected)
      await page.locator('.stats').waitFor()
    }
    await verifySubset([23,2,2,[1,2],[],0])
    await click('考试清单')
    await page.getByLabel('选择数据库').check()
    await page.getByLabel('选择数据结构').uncheck()
    await page.getByLabel('选择计算机网络').uncheck()
    await click('开始规划')
    assert.equal(await page.getByLabel(/当前卷面估分/).inputValue(),'75')
    assert.equal(await page.getByLabel(/平时估分/).inputValue(),'80')
    await page.setViewportSize({width:390,height:844})
    await click('添加知识点')
    await fillTopic({name:'短练习',minutes:60,gain:25})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await saveTopic()
    await page.setViewportSize({width:1280,height:720})
    await click('设置时间与目标')
    await page.getByLabel(/时间预算/).fill('300')
    for (const goal of [0,1]) {
      await page.locator('.choice').nth(goal).click()
      await verifySubset([25,1,1,[4],[3],240])
      await click('调整并重算')
    }
    console.log('T05、T09 通过')
    await click('重新计算')
    await page.locator('.stats').waitFor()
    await click('考试清单')
    await click('编辑数据库')
    await fill({credits:4,finalWeightPercent:0})
    await submit('保存考试')
    await click('查看方案')
    assert.equal(await page.locator('.stats').count(),0)
    await verifySubset([0,1,1,[],[3,4],300])
    assert.match(await page.innerText('.stats'),/4\s*\/\s*4/)
    console.log('修改权重后重算、零占比通过')
    await click('考试清单')
    await page.getByLabel('选择数据结构').check()
    await click('删除数据结构')
    await submit('确认删除')
    await page.reload()
    await page.getByLabel('选择数据库').waitFor()
    assert.equal(await page.locator('tbody tr').count(),2)
    assert.deepEqual(errors,[])
    console.log('刷新恢复与删除通过')
  } catch (err) {
    if (page) console.error(await page.innerText('body'))
    throw err
  } finally {
    if (browser) await browser.close()
    if (server.pid && server.exitCode===null) {
      const done=once(server,'exit')
      server.kill()
      await done
    }
  }
}
run().catch(e=>{ console.error(e);process.exitCode=1 })
