require('reflect-metadata');
const { AppDataSource } = require('./dist/data-source');
const { StationAnalysisService } = require('./dist/services/StationAnalysisService');

async function test() {
  await AppDataSource.initialize();
  console.log('数据库连接成功\n');

  const service = new StationAnalysisService();
  const currentYear = new Date().getFullYear();
  console.log('当前年份:', currentYear, '\n');

  try {
    console.log('=== 测试平溪村站点 (stationId=5, villageId=5) ===');
    const r = await service.analyzeStation(5, currentYear);
    console.log('stationName:', r.stationName);
    console.log('currentStudents:', r.currentStudents, typeof r.currentStudents);
    console.log('totalCapacity:', r.totalCapacity, typeof r.totalCapacity);
    console.log('currentPassengerCount:', r.currentPassengerCount, typeof r.currentPassengerCount);
    console.log('overloadRate:', r.overloadRate, typeof r.overloadRate);
    console.log('isOverloaded:', r.isOverloaded);
    console.log('\n计算验证:');
    console.log('  (currentPassengerCount - totalCapacity) =', r.currentPassengerCount - r.totalCapacity);
    console.log('  / totalCapacity =', (r.currentPassengerCount - r.totalCapacity) / r.totalCapacity);
    console.log('  * 100 =', ((r.currentPassengerCount - r.totalCapacity) / r.totalCapacity) * 100);
    console.log('  > 0 =', ((r.currentPassengerCount - r.totalCapacity) / r.totalCapacity) * 100 > 0);

    console.log('\n=== 测试 getOverloadedStations (townId=1) ===');
    try {
      const overloaded = await service.getOverloadedStations(1, currentYear);
      console.log('成功，超载站点数量:', overloaded.length);
    } catch (e) {
      console.log('报错:', e.message);
      console.log('堆栈:', e.stack);
    }
  } catch (e) {
    console.error('analyzeStation 错误:', e.message);
    console.error('堆栈:', e.stack);
  }

  await AppDataSource.destroy();
}

test().catch(e => {
  console.error('顶层错误:', e);
  process.exit(1);
});
