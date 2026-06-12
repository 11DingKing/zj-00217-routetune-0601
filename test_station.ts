import 'reflect-metadata';
import { AppDataSource } from './src/data-source';
import { StationAnalysisService } from './src/services/StationAnalysisService';

async function test() {
  await AppDataSource.initialize();
  console.log('数据库连接成功');

  const service = new StationAnalysisService();
  const currentYear = new Date().getFullYear();

  try {
    console.log('\n=== 测试 analyzeAllStations (溪口镇 townId=1) ===');
    const results = await service.analyzeAllStations(1, currentYear);
    results.forEach(r => {
      console.log(`\n站点: ${r.stationName}`);
      console.log(`  当前学生: ${r.currentStudents}`);
      console.log(`  总容量: ${r.totalCapacity}`);
      console.log(`  当前乘客: ${r.currentPassengerCount}`);
      console.log(`  超载率: ${r.overloadRate.toFixed(2)}%`);
      console.log(`  是否超载: ${r.isOverloaded}`);
    });

    console.log('\n=== 测试 getOverloadedStations (溪口镇 townId=1) ===');
    const overloaded = await service.getOverloadedStations(1, currentYear);
    console.log(`超载站点数量: ${overloaded.length}`);
    overloaded.forEach(s => console.log(`  - ${s.stationName}: 超载率 ${s.overloadRate.toFixed(2)}%`));
  } catch (e) {
    console.error('错误:', e);
  }

  await AppDataSource.destroy();
}

test();
