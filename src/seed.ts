import 'reflect-metadata';
import { AppDataSource } from './data-source';
import { Town } from './entities/Town';
import { Village } from './entities/Village';
import { SchoolStage } from './entities/SchoolStage';
import { StudentSource } from './entities/StudentSource';
import { Route } from './entities/Route';
import { Station } from './entities/Station';
import { RouteStation } from './entities/RouteStation';
import { Trip } from './entities/Trip';
import { Proposal } from './entities/Proposal';
import { ApprovalRecord } from './entities/ApprovalRecord';

async function seed() {
  await AppDataSource.initialize();
  console.log('开始初始化数据...');

  const townRepo = AppDataSource.getRepository(Town);
  const villageRepo = AppDataSource.getRepository(Village);
  const schoolStageRepo = AppDataSource.getRepository(SchoolStage);
  const studentSourceRepo = AppDataSource.getRepository(StudentSource);
  const routeRepo = AppDataSource.getRepository(Route);
  const stationRepo = AppDataSource.getRepository(Station);
  const routeStationRepo = AppDataSource.getRepository(RouteStation);
  const tripRepo = AppDataSource.getRepository(Trip);
  const proposalRepo = AppDataSource.getRepository(Proposal);
  const approvalRecordRepo = AppDataSource.getRepository(ApprovalRecord);

  const currentYear = new Date().getFullYear();

  const towns = await townRepo.save([
    { name: '溪口镇', code: 'XK001' },
    { name: '岩头镇', code: 'YT002' },
    { name: '鹤浦镇', code: 'HP003' }
  ]);
  console.log('创建乡镇:', towns.map(t => t.name));

  const schoolStages = await schoolStageRepo.save([
    { name: '小学', code: 'PRIMARY', description: '小学1-6年级' },
    { name: '初中', code: 'MIDDLE', description: '初中7-9年级' },
    { name: '幼儿园', code: 'KINDERGARTEN', description: '幼儿园' }
  ]);
  console.log('创建学段:', schoolStages.map(s => s.name));

  const xikouVillages = await villageRepo.save([
    { name: '溪口一村', code: 'XK001-01', townId: towns[0].id, distanceFromTown: 2 },
    { name: '溪口二村', code: 'XK001-02', townId: towns[0].id, distanceFromTown: 3.5 },
    { name: '溪口三村', code: 'XK001-03', townId: towns[0].id, distanceFromTown: 5 },
    { name: '高峰村', code: 'XK001-04', townId: towns[0].id, distanceFromTown: 8 },
    { name: '平溪村', code: 'XK001-05', townId: towns[0].id, distanceFromTown: 6.5 }
  ]);

  const yantouVillages = await villageRepo.save([
    { name: '岩头村', code: 'YT002-01', townId: towns[1].id, distanceFromTown: 1 },
    { name: '下宅村', code: 'YT002-02', townId: towns[1].id, distanceFromTown: 4 },
    { name: '上叶村', code: 'YT002-03', townId: towns[1].id, distanceFromTown: 5.5 },
    { name: '广渡村', code: 'YT002-04', townId: towns[1].id, distanceFromTown: 7 }
  ]);

  const hepuVillages = await villageRepo.save([
    { name: '鹤进村', code: 'HP003-01', townId: towns[2].id, distanceFromTown: 2.5 },
    { name: '浦南村', code: 'HP003-02', townId: towns[2].id, distanceFromTown: 3 },
    { name: '双丰村', code: 'HP003-03', townId: towns[2].id, distanceFromTown: 6 },
    { name: '吉安村', code: 'HP003-04', townId: towns[2].id, distanceFromTown: 9 }
  ]);

  const allVillages = [...xikouVillages, ...yantouVillages, ...hepuVillages];
  console.log('创建村庄:', allVillages.length, '个');

  const studentData: Array<{
    villageId: number;
    schoolStageId: number;
    year: number;
    studentCount: number;
    boardingCount?: number;
  }> = [];

  const villageTrends: Record<number, Record<number, number[]>> = {
    [xikouVillages[0].id]: { 1: [45, 42, 38, 35, 32], 2: [32, 30, 28, 25, 22] },
    [xikouVillages[1].id]: { 1: [38, 36, 34, 30, 28], 2: [25, 24, 22, 20, 18] },
    [xikouVillages[2].id]: { 1: [30, 28, 25, 22, 18], 2: [20, 18, 16, 14, 10] },
    [xikouVillages[3].id]: { 1: [15, 12, 10, 8, 5], 2: [10, 8, 6, 4, 2] },
    [xikouVillages[4].id]: { 1: [52, 55, 58, 62, 68], 2: [35, 38, 42, 45, 50] },
    [yantouVillages[0].id]: { 1: [48, 50, 52, 55, 58], 2: [30, 32, 35, 38, 42] },
    [yantouVillages[1].id]: { 1: [28, 26, 24, 20, 16], 2: [18, 16, 14, 12, 8] },
    [yantouVillages[2].id]: { 1: [22, 20, 18, 15, 12], 2: [14, 12, 10, 8, 5] },
    [yantouVillages[3].id]: { 1: [8, 6, 5, 3, 2], 2: [5, 4, 3, 2, 1] },
    [hepuVillages[0].id]: { 1: [42, 44, 46, 48, 52], 2: [28, 30, 32, 35, 38] },
    [hepuVillages[1].id]: { 1: [35, 38, 42, 45, 50], 2: [22, 25, 28, 32, 36] },
    [hepuVillages[2].id]: { 1: [25, 23, 21, 18, 15], 2: [16, 14, 12, 10, 7] },
    [hepuVillages[3].id]: { 1: [12, 10, 8, 6, 4], 2: [8, 6, 5, 3, 2] }
  };

  for (const village of allVillages) {
    for (const stage of schoolStages.slice(0, 2)) {
      const trends = villageTrends[village.id]?.[stage.id] || [];
      for (let i = 0; i < 5; i++) {
        const year = currentYear - 4 + i;
        const count = trends[i] || Math.floor(Math.random() * 30) + 10;
        studentData.push({
          villageId: village.id,
          schoolStageId: stage.id,
          year,
          studentCount: count,
          boardingCount: Math.floor(count * 0.3)
        });
      }
    }
  }

  await studentSourceRepo.save(studentData);
  console.log('创建生源数据:', studentData.length, '条');

  const stations: Station[] = [];
  for (const village of allVillages) {
    const station = await stationRepo.save({
      name: `${village.name}上车点`,
      code: `ST${village.code}`,
      villageId: village.id,
      capacity: 30,
      address: `${village.name}村委会门口`,
      isActive: true
    });
    stations.push(station);
  }
  console.log('创建站点:', stations.length, '个');

  const routes = await routeRepo.save([
    {
      name: '溪口镇1号线',
      code: 'XK-L01',
      townId: towns[0].id,
      startStation: xikouVillages[3].name,
      endStation: '溪口镇中心学校',
      totalDistance: 8,
      oneWayDuration: 25,
      schoolName: '溪口镇中心学校',
      status: 1
    },
    {
      name: '溪口镇2号线',
      code: 'XK-L02',
      townId: towns[0].id,
      startStation: xikouVillages[4].name,
      endStation: '溪口镇中心学校',
      totalDistance: 6.5,
      oneWayDuration: 20,
      schoolName: '溪口镇中心学校',
      status: 1
    },
    {
      name: '岩头镇1号线',
      code: 'YT-L01',
      townId: towns[1].id,
      startStation: yantouVillages[3].name,
      endStation: '岩头镇中学',
      totalDistance: 7,
      oneWayDuration: 22,
      schoolName: '岩头镇中学',
      status: 1
    },
    {
      name: '鹤浦镇1号线',
      code: 'HP-L01',
      townId: towns[2].id,
      startStation: hepuVillages[3].name,
      endStation: '鹤浦镇中心小学',
      totalDistance: 9,
      oneWayDuration: 28,
      schoolName: '鹤浦镇中心小学',
      status: 1
    }
  ]);
  console.log('创建线路:', routes.length, '条');

  const routeStationsData = [
    { routeId: routes[0].id, stations: [3, 2, 1, 0].map(i => ({ station: stations[i], seq: 4 - i })) },
    { routeId: routes[1].id, stations: [4, 1, 0].map(i => ({ station: stations[i], seq: i === 4 ? 1 : i === 1 ? 2 : 3 })) },
    { routeId: routes[2].id, stations: [8, 7, 6, 5].map(i => ({ station: stations[i], seq: i - 4 })) },
    { routeId: routes[3].id, stations: [12, 11, 10, 9].map(i => ({ station: stations[i], seq: i - 8 })) }
  ];

  for (const rsData of routeStationsData) {
    for (const { station, seq } of rsData.stations) {
      await routeStationRepo.save({
        routeId: rsData.routeId,
        stationId: station.id,
        sequence: seq,
        distanceFromStart: (seq - 1) * 2,
        estimatedArrivalTime: (seq - 1) * 5,
        isActive: true
      });
    }
  }
  console.log('创建线路站点关联');

  const tripsData = [
    { routeId: routes[0].id, direction: 'go' as const, times: ['06:30', '06:45'] },
    { routeId: routes[0].id, direction: 'return' as const, times: ['17:00', '17:15'] },
    { routeId: routes[1].id, direction: 'go' as const, times: ['06:25', '06:40'] },
    { routeId: routes[1].id, direction: 'return' as const, times: ['16:55', '17:10'] },
    { routeId: routes[2].id, direction: 'go' as const, times: ['06:35', '06:50'] },
    { routeId: routes[2].id, direction: 'return' as const, times: ['17:05', '17:20'] },
    { routeId: routes[3].id, direction: 'go' as const, times: ['06:20', '06:35'] },
    { routeId: routes[3].id, direction: 'return' as const, times: ['16:50', '17:05'] }
  ];

  for (const td of tripsData) {
    for (const time of td.times) {
      await tripRepo.save({
        routeId: td.routeId,
        departureTime: time,
        direction: td.direction,
        capacity: 45,
        isActive: true,
        vehicleNumber: `浙J·${Math.floor(Math.random() * 90000 + 10000)}`,
        driverName: ['张三', '李四', '王五', '赵六'][Math.floor(Math.random() * 4)]
      });
    }
  }
  console.log('创建班次');

  const proposals = await proposalRepo.save([
    {
      title: '关于撤销高峰村站点的提案',
      type: 'remove_station',
      routeId: routes[0].id,
      description: '高峰村生源逐年减少，近3年学生数从25人降至7人，且继续呈下降趋势。建议撤销高峰村上车点，学生合并至溪口三村上车点乘车。',
      adjustmentContent: {
        removedStations: [stations[3].id]
      },
      status: 'pending_review',
      submitterName: '调度员小王',
      submitterDepartment: '运输调度科'
    },
    {
      title: '关于平溪村增加站点的提案',
      type: 'add_station',
      routeId: routes[1].id,
      description: '平溪村近年搬迁入住新增住户较多，学生数逐年增长（68人，年增10%），现有溪口2号线已超载。建议新增平溪村站点至2号线，并增加一个班次。',
      adjustmentContent: {
        addedStations: [
          { stationId: stations[4].id, sequence: 2, distanceFromStart: 3 }
        ],
        addedTrips: [
          { departureTime: '06:55', direction: 'go', capacity: 45 }
        ]
      },
      status: 'pending_review',
      submitterName: '调度员小李',
      submitterDepartment: '运输调度科'
    },
    {
      title: '关于岩头镇1号线调整走向的提案',
      type: 'change_route',
      routeId: routes[2].id,
      description: '广渡村生源严重萎缩（仅3人），而上叶村生源增长。建议调整1号线走向，不再经过广渡村，改走新开通的村道经过上叶村新区，缩短运行时间。',
      adjustmentContent: {
        newRoutePath: [stations[5].id, stations[7].id, stations[6].id]
      },
      status: 'reviewing',
      submitterName: '调度员老张',
      submitterDepartment: '运输调度科',
      reviewerName: '科室审核员'
    }
  ]);
  console.log('创建待审提案:', proposals.length, '条');

  for (const proposal of proposals) {
    await approvalRecordRepo.save({
      proposalId: proposal.id,
      action: 'submit',
      role: 'department_reviewer',
      operatorName: proposal.submitterName,
      operatorDepartment: proposal.submitterDepartment,
      opinion: '提交提案',
      remark: '系统初始化数据'
    });

    if (proposal.status === 'reviewing') {
      await approvalRecordRepo.save({
        proposalId: proposal.id,
        action: 'submit',
        role: 'department_reviewer',
        operatorName: proposal.reviewerName,
        opinion: '提交科室初审',
        remark: '系统初始化数据'
      });
    }
  }

  console.log('初始化数据完成！');
  console.log('');
  console.log('=== 初始化数据概览 ===');
  console.log(`乡镇: ${towns.length} 个`);
  console.log(`村庄: ${allVillages.length} 个`);
  console.log(`学段: ${schoolStages.length} 个`);
  console.log(`生源记录: ${studentData.length} 条 (覆盖5年)`);
  console.log(`站点: ${stations.length} 个`);
  console.log(`线路: ${routes.length} 条`);
  console.log(`提案: ${proposals.length} 条待审核`);
  console.log('');
  console.log('=== 待审核提案 ===');
  proposals.forEach(p => {
    console.log(`- [${p.status}] ${p.title} (${p.type})`);
  });
  console.log('');
  console.log('=== 生源变化趋势 (溪口镇) ===');
  console.log('高峰村(萎缩): 15→12→10→8→5 人 (-67%)');
  console.log('平溪村(增长): 52→55→58→62→68 人 (+31%)');
  console.log('');

  await AppDataSource.destroy();
  process.exit(0);
}

seed().catch(error => {
  console.error('初始化数据失败:', error);
  process.exit(1);
});
