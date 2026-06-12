require('reflect-metadata');
const { AppDataSource } = require('./src/data-source');
const { StationAnalysisService } = require('./src/services/StationAnalysisService');

async function test() {
  await AppDataSource.initialize();
  console.log('数据库连接成功\n');

  const service = new StationAnalysisService();
  const currentYear = new Date().getFullYear();
  console.log('当前年份:', currentYear);

  try {
    console.log('=== 1. 单独测试平溪村站点 (stationId=5) ===');
    const r = await service.analyzeStation(5, currentYear);
    console.log(JSON.stringify({
      stationName: r.stationName,
      currentStudents: r.currentStudents,
      totalCapacity: r.totalCapacity,
      stationCapacity_value: '待查',
      routeCapacity_value: '待查',
      currentPassengerCount: r.currentPassengerCount,
      overloadRate: r.overloadRate,
      isOverloaded: r.isOverloaded,
      typeof_totalCapacity: typeof r.totalCapacity,
      typeof_currentPassengerCount: typeof r.currentPassengerCount,
      typeof_overloadRate: typeof r.overloadRate
    }, null, 2));

    console.log('\n=== 2. 测试 analyzeAllStations (溪口镇 townId=1) ===');
    const results = await service.analyzeAllStations(1, currentYear);
    console.log('返回站点数:', results.length);
    results.forEach(s => {
      console.log(`  ${s.stationName}: students=${s.currentStudents}, capacity=${s.totalCapacity}, passengers=${s.currentPassengerCount}, overloadRate=${s.overloadRate.toFixed(1)}%, isOverloaded=${s.isOverloaded}`);
    });

    console.log('\n=== 3. 测试 getOverloadedStations (溪口镇 townId=1) ===');
    const overloaded = await service.getOverloadedStations(1, currentYear);
    console.log('超载站点数量:', overloaded.length);
  } catch (e) {
    console.error('错误详情:', e);
    console.error('错误堆栈:', e.stack);
  }

  await AppDataSource.destroy();
}

test().catch(e => {
  console.error('顶层错误:', e);
  process.exit(1);
});
