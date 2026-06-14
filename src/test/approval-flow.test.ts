import 'reflect-metadata';
import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import { DataSource, Repository } from 'typeorm';

import { AppDataSource } from '../data-source';
import { Town } from '../entities/Town';
import { Village } from '../entities/Village';
import { SchoolStage } from '../entities/SchoolStage';
import { StudentSource } from '../entities/StudentSource';
import { Station } from '../entities/Station';
import { Route } from '../entities/Route';
import { RouteStation } from '../entities/RouteStation';
import { Trip } from '../entities/Trip';
import { Proposal } from '../entities/Proposal';
import { ApprovalRecord } from '../entities/ApprovalRecord';
import { AdjustmentHistory } from '../entities/AdjustmentHistory';
import { SimulationPlan } from '../entities/SimulationPlan';

import { ProposalService } from '../services/ProposalService';
import { AdjustmentHistoryService } from '../services/AdjustmentHistoryService';
import { StationAnalysisService } from '../services/StationAnalysisService';

const TEST_DB_PATH = path.resolve(__dirname, '../../test_routetune.db');
const ORIG_DB_PATH = path.resolve(__dirname, '../../routetune.db');

let TestDataSource: DataSource;

let townRepo: Repository<Town>;
let villageRepo: Repository<Village>;
let schoolStageRepo: Repository<SchoolStage>;
let studentSourceRepo: Repository<StudentSource>;
let stationRepo: Repository<Station>;
let routeRepo: Repository<Route>;
let routeStationRepo: Repository<RouteStation>;
let tripRepo: Repository<Trip>;
let proposalRepo: Repository<Proposal>;
let approvalRecordRepo: Repository<ApprovalRecord>;
let adjustmentHistoryRepo: Repository<AdjustmentHistory>;

let proposalService: ProposalService;
let historyService: AdjustmentHistoryService;
let stationAnalysisService: StationAnalysisService;

const CURRENT_YEAR = 2026;

interface TestFixtures {
  town: Town;
  villages: Village[];
  schoolStages: SchoolStage[];
  stations: Station[];
  route: Route;
}

let fixtures: TestFixtures;

async function initTestDB() {
  if (AppDataSource.isInitialized) {
    await AppDataSource.destroy();
  }
  if (fs.existsSync(TEST_DB_PATH)) {
    fs.unlinkSync(TEST_DB_PATH);
  }

  TestDataSource = new DataSource({
    type: 'sqlite',
    database: TEST_DB_PATH,
    synchronize: true,
    logging: false,
    entities: [
      Town, Village, SchoolStage, StudentSource, Station, Route,
      RouteStation, Trip, Proposal, ApprovalRecord, AdjustmentHistory, SimulationPlan,
    ],
  });
  await TestDataSource.initialize();

  (AppDataSource as any).isInitialized = true;
  ['manager', 'queryRunner', 'driver', 'options'].forEach(k => {
    (AppDataSource as any)[k] = (TestDataSource as any)[k];
  });
  (AppDataSource as any).initialize = () => Promise.resolve(AppDataSource);
  (AppDataSource as any).destroy = () => Promise.resolve();
  (AppDataSource as any).createQueryRunner = () => TestDataSource.createQueryRunner();
  Object.defineProperty(AppDataSource, 'isInitialized', {
    get() { return TestDataSource.isInitialized; }
  });

  townRepo = TestDataSource.getRepository(Town);
  villageRepo = TestDataSource.getRepository(Village);
  schoolStageRepo = TestDataSource.getRepository(SchoolStage);
  studentSourceRepo = TestDataSource.getRepository(StudentSource);
  stationRepo = TestDataSource.getRepository(Station);
  routeRepo = TestDataSource.getRepository(Route);
  routeStationRepo = TestDataSource.getRepository(RouteStation);
  tripRepo = TestDataSource.getRepository(Trip);
  proposalRepo = TestDataSource.getRepository(Proposal);
  approvalRecordRepo = TestDataSource.getRepository(ApprovalRecord);
  adjustmentHistoryRepo = TestDataSource.getRepository(AdjustmentHistory);

  proposalService = new ProposalService();
  historyService = new AdjustmentHistoryService();
  stationAnalysisService = new StationAnalysisService();
}

async function destroyTestDB() {
  if (TestDataSource && TestDataSource.isInitialized) {
    await TestDataSource.destroy();
  }
  if (fs.existsSync(TEST_DB_PATH)) {
    fs.unlinkSync(TEST_DB_PATH);
  }
}

async function seedFixtures(): Promise<TestFixtures> {
  const town = await townRepo.save({ name: '测试镇', code: 'TEST001' });

  const schoolStages = await schoolStageRepo.save([
    { name: '小学', code: 'PRIMARY', description: '小学' },
    { name: '初中', code: 'MIDDLE', description: '初中' },
  ]);

  const villages = await villageRepo.save([
    { name: 'A村', code: 'A001', townId: town.id, distanceFromTown: 2 },
    { name: 'B村', code: 'B002', townId: town.id, distanceFromTown: 4 },
    { name: 'C村', code: 'C003', townId: town.id, distanceFromTown: 6 },
    { name: 'D村', code: 'D004', townId: town.id, distanceFromTown: 8 },
  ]);

  const studentSources: Partial<StudentSource>[] = [];
  const villageStudents = [
    { villageIdx: 0, primary: 30, middle: 20 },
    { villageIdx: 1, primary: 25, middle: 15 },
    { villageIdx: 2, primary: 18, middle: 12 },
    { villageIdx: 3, primary: 8, middle: 5 },
  ];
  for (const vs of villageStudents) {
    studentSources.push({
      villageId: villages[vs.villageIdx].id,
      schoolStageId: schoolStages[0].id,
      year: CURRENT_YEAR,
      studentCount: vs.primary,
      boardingCount: Math.floor(vs.primary * 0.3),
    });
    studentSources.push({
      villageId: villages[vs.villageIdx].id,
      schoolStageId: schoolStages[1].id,
      year: CURRENT_YEAR,
      studentCount: vs.middle,
      boardingCount: Math.floor(vs.middle * 0.3),
    });
  }
  await studentSourceRepo.save(studentSources);

  const stations = await stationRepo.save([
    { name: 'A村上车点', code: 'ST-A', villageId: villages[0].id, capacity: 30, isActive: true },
    { name: 'B村上车点', code: 'ST-B', villageId: villages[1].id, capacity: 30, isActive: true },
    { name: 'C村上车点', code: 'ST-C', villageId: villages[2].id, capacity: 30, isActive: true },
    { name: 'D村上车点', code: 'ST-D', villageId: villages[3].id, capacity: 20, isActive: true },
  ]);

  const route = await routeRepo.save({
    name: '测试镇1号线',
    code: 'TEST-L01',
    townId: town.id,
    startStation: 'D村上车点',
    endStation: '测试镇中心学校',
    totalDistance: 8,
    oneWayDuration: 25,
    schoolName: '测试镇中心学校',
    status: 1,
  });

  const stationOrder = [3, 2, 1, 0];
  for (let i = 0; i < stationOrder.length; i++) {
    await routeStationRepo.save({
      routeId: route.id,
      stationId: stations[stationOrder[i]].id,
      sequence: i + 1,
      distanceFromStart: i * 2,
      estimatedArrivalTime: i * 5,
      isActive: true,
    });
  }

  const trips = [
    { departureTime: '06:30', direction: 'go' as const },
    { departureTime: '06:45', direction: 'go' as const },
    { departureTime: '17:00', direction: 'return' as const },
    { departureTime: '17:15', direction: 'return' as const },
  ];
  for (const t of trips) {
    await tripRepo.save({
      routeId: route.id,
      departureTime: t.departureTime,
      direction: t.direction,
      capacity: 45,
      isActive: true,
    });
  }

  return { town, villages, schoolStages, stations, route };
}

function assertEq(actual: any, expected: any, msg?: string) {
  assert.strictEqual(actual, expected, msg || `期望 ${expected}, 实际 ${actual}`);
}

function assertIncludes(str: string, substr: string, msg?: string) {
  assert.ok(str.includes(substr), msg || `期望字符串包含 "${substr}", 实际 "${str}"`);
}

let testResults: { name: string; passed: boolean; error?: string }[] = [];

async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    testResults.push({ name, passed: true });
    console.log(`  ✅ ${name}`);
  } catch (err: any) {
    testResults.push({ name, passed: false, error: err.message });
    console.log(`  ❌ ${name}`);
    console.log(`     ${err.message}`);
  }
}

async function beforeEachTest() {
  const tables = [
    'approval_record', 'adjustment_history', 'proposal',
    'trip', 'route_station', 'route', 'station',
    'student_source', 'village', 'school_stage', 'town',
  ];
  for (const tbl of tables) {
    await TestDataSource.query(`DELETE FROM "${tbl}"`);
  }
  fixtures = await seedFixtures();
}

async function runAllTests() {
  console.log('\n=== 线路微调核心审批联动自动化测试 ===\n');

  console.log('【初始化】创建隔离测试数据库...');
  await initTestDB();
  console.log(`【初始化】测试数据库: ${TEST_DB_PATH}\n`);

  console.log('━━━ 场景一：完整审批链路（提交 → 初审 → 审批 → 生效）━━━');
  await beforeEachTest();
  await test_01_full_approval_flow();

  console.log('\n━━━ 场景二：被驳回的提案绝不能生效 ━━━');
  await beforeEachTest();
  await test_02_rejected_proposal_cannot_effect();

  console.log('\n━━━ 场景三：同一条线两次调整各记一笔历史 ━━━');
  await beforeEachTest();
  await test_03_multiple_adjustments_history();

  console.log('\n━━━ 场景四：撤站时受影响学生人数要算对 ━━━');
  await beforeEachTest();
  await test_04_remove_station_affected_students();

  console.log('\n【清理】销毁测试数据库...');
  await destroyTestDB();
  console.log('【清理】完成\n');

  const passed = testResults.filter(r => r.passed).length;
  const failed = testResults.filter(r => !r.passed).length;
  console.log('═════════════════════════════════════');
  console.log(`总计: ${testResults.length}  |  通过: ${passed}  |  失败: ${failed}`);
  console.log('═════════════════════════════════════');

  if (failed > 0) {
    process.exit(1);
  }
}

async function test_01_full_approval_flow() {
  await test('提案创建成功，初始状态为 pending_review', async () => {
    const stationToRemove = fixtures.stations[3];
    const proposal = await proposalService.createProposal({
      title: '撤销D村上车点并新增班次',
      type: 'remove_station',
      routeId: fixtures.route.id,
      description: 'D村生源萎缩，撤销该站点，并新增一个上午班次',
      adjustmentContent: {
        removedStations: [stationToRemove.id],
        addedTrips: [{ departureTime: '07:00', direction: 'go', capacity: 45 }],
      },
      submitterName: '调度员甲',
      submitterDepartment: '运输调度科',
    }, CURRENT_YEAR);

    assertEq(proposal.status, 'pending_review', '提案初始状态应为 pending_review');
    assertEq(proposal.submitterName, '调度员甲');
    assert.ok(proposal.id > 0, '应有提案ID');

    const records = await approvalRecordRepo.find({ where: { proposalId: proposal.id } });
    assertEq(records.length, 1, '创建时应有1条提交记录');
    assertEq(records[0].action, 'submit');
    assertEq(records[0].role, 'department_reviewer');
  });

  let proposalId: number;

  await test('科室初审通过，状态变为 pending_approval', async () => {
    const stationToRemove = fixtures.stations[3];
    const proposal = await proposalService.createProposal({
      title: '撤销D村上车点并新增班次',
      type: 'remove_station',
      routeId: fixtures.route.id,
      description: 'D村生源萎缩，撤销该站点，并新增一个上午班次',
      adjustmentContent: {
        removedStations: [stationToRemove.id],
        addedTrips: [{ departureTime: '07:00', direction: 'go', capacity: 45 }],
      },
      submitterName: '调度员甲',
      submitterDepartment: '运输调度科',
    }, CURRENT_YEAR);
    proposalId = proposal.id;

    await proposalService.submitForReview(proposalId, '科室审核员');

    const reviewed = await proposalService.departmentReview(proposalId, {
      reviewerName: '科室审核员',
      opinion: '情况属实，同意提交领导审批',
      pass: true,
    });

    assertEq(reviewed.status, 'pending_approval', '初审通过后应为 pending_approval');
    assertEq(reviewed.reviewerName, '科室审核员');
    assertEq(reviewed.reviewOpinion, '情况属实，同意提交领导审批');
    assert.ok(reviewed.reviewedAt, '应有审核时间');

    const records = await approvalRecordRepo.find({ where: { proposalId } });
    const reviewRecord = records.find(r => r.action === 'review');
    assert.ok(reviewRecord, '应有 review 审批记录');
    assertEq(reviewRecord.role, 'department_reviewer');
  });

  await test('分管领导审批通过，状态变为 approved', async () => {
    const approved = await proposalService.leaderApproval(proposalId, {
      approverName: '李副镇长',
      opinion: '同意该调整方案',
      pass: true,
    });

    assertEq(approved.status, 'approved', '领导通过后应为 approved');
    assertEq(approved.approverName, '李副镇长');
    assert.ok(approved.approvedAt, '应有审批时间');

    const records = await approvalRecordRepo.find({ where: { proposalId } });
    const approveRecord = records.find(r => r.action === 'approve');
    assert.ok(approveRecord, '应有 approve 审批记录');
    assertEq(approveRecord.role, 'leader');
  });

  let beforeStationsCount: number;
  let beforeTripsCount: number;

  await test('生效前：线路仍有4个站点、4个班次（变动未发生）', async () => {
    beforeStationsCount = await routeStationRepo.count({
      where: { routeId: fixtures.route.id, isActive: true },
    });
    beforeTripsCount = await tripRepo.count({
      where: { routeId: fixtures.route.id, isActive: true },
    });
    assertEq(beforeStationsCount, 4, '生效前应有4个活跃站点');
    assertEq(beforeTripsCount, 4, '生效前应有4个活跃班次');

    const historyCount = await adjustmentHistoryRepo.count({ where: { routeId: fixtures.route.id } });
    assertEq(historyCount, 0, '生效前无调整历史');
  });

  await test('执行生效：状态变为 effective，线路站点和班次按预期更新', async () => {
    const result = await proposalService.effectProposal(proposalId, '系统管理员');

    assertEq(result.proposal.status, 'effective', '生效后状态应为 effective');
    assert.ok(result.proposal.effectiveAt, '应有生效时间');
    assertEq(result.history.routeId, fixtures.route.id, '历史记录关联正确线路');
    assertEq(result.history.proposalId, proposalId, '历史记录关联正确提案');

    const activeStations = await routeStationRepo.find({
      where: { routeId: fixtures.route.id, isActive: true },
      order: { sequence: 'ASC' },
    });
    assertEq(activeStations.length, 3, '撤站后应剩3个活跃站点');

    const removedStation = fixtures.stations[3];
    const removedStillActive = activeStations.find(rs => rs.stationId === removedStation.id);
    assert.ok(!removedStillActive, 'D村站点应已被禁用');

    const stationEntity = await stationRepo.findOneBy({ id: removedStation.id });
    assertEq(stationEntity?.isActive, false, '站点实体 isActive 应为 false');

    const activeTrips = await tripRepo.find({
      where: { routeId: fixtures.route.id, isActive: true },
    });
    assertEq(activeTrips.length, 5, '新增1个班次后应有5个活跃班次');

    const newTrip = activeTrips.find(t => t.departureTime === '07:00');
    assert.ok(newTrip, '应存在 07:00 新班次');
    assertEq(newTrip.direction, 'go');
    assertEq(newTrip.capacity, 45);

    const effectRecord = await approvalRecordRepo.findOne({
      where: { proposalId, action: 'effect' },
    });
    assert.ok(effectRecord, '应有 effect 审批记录');
    assertEq(effectRecord.operatorName, '系统管理员');
  });

  await test('调整历史记录正确：before 4站4班，after 3站5班', async () => {
    const histories = await historyService.getHistories({ routeId: fixtures.route.id });
    assertEq(histories.length, 1, '应有1条调整历史');

    const h = histories[0];
    assertEq(h.type, 'remove_station');
    assertEq(h.title, '撤销D村上车点并新增班次');
    assertEq(h.operatorName, '系统管理员');
    assert.ok(h.adjustedAt, '应有调整时间');

    assertEq(h.beforeAdjustment?.stations?.length, 4, 'before 应有4个站');
    assertEq(h.beforeAdjustment?.trips?.length, 4, 'before 应有4个班');
    assertEq(h.afterAdjustment?.stations?.length, 3, 'after 应有3个站');
    assertEq(h.afterAdjustment?.trips?.length, 5, 'after 应有5个班');

    const beforeNames = h.beforeAdjustment?.stations?.map(s => s.name).join(',') || '';
    const afterNames = h.afterAdjustment?.stations?.map(s => s.name).join(',') || '';
    assertIncludes(beforeNames, 'D村上车点', 'before 应含 D村上车点');
    assert.ok(!afterNames.includes('D村上车点'), 'after 不应含 D村上车点');

    const historyCount = await historyService.getRouteAdjustmentCount(fixtures.route.id);
    assertEq(historyCount, 1, 'getRouteAdjustmentCount 应返回 1');
  });

  await test('线路起止站自动更新：首站变C村上车点', async () => {
    const updatedRoute = await routeRepo.findOneBy({ id: fixtures.route.id });
    assertEq(updatedRoute?.startStation, 'C村上车点', '撤掉D村后首站应为C村');
  });
}

async function test_02_rejected_proposal_cannot_effect() {
  let rejectedProposalId: number;

  await test('科室初审驳回：状态变为 rejected', async () => {
    const stationToRemove = fixtures.stations[0];
    const proposal = await proposalService.createProposal({
      title: '不合理提案：撤掉A村（生源多）',
      type: 'remove_station',
      routeId: fixtures.route.id,
      description: '随便撤一个站',
      adjustmentContent: { removedStations: [stationToRemove.id] },
      submitterName: '新人调度',
      submitterDepartment: '运输调度科',
    }, CURRENT_YEAR);
    rejectedProposalId = proposal.id;

    await proposalService.submitForReview(rejectedProposalId, '科室审核员');

    const rejected = await proposalService.departmentReview(rejectedProposalId, {
      reviewerName: '科室审核员',
      opinion: 'A村有50名学生乘车，撤站不合理，驳回！',
      pass: false,
    });

    assertEq(rejected.status, 'rejected', '初审驳回后状态应为 rejected');
    assertEq(rejected.reviewOpinion, 'A村有50名学生乘车，撤站不合理，驳回！');
    assert.ok(rejected.rejectedAt, '应有驳回时间');

    const records = await approvalRecordRepo.find({ where: { proposalId: rejectedProposalId } });
    const rejectRecord = records.find(r => r.action === 'reject');
    assert.ok(rejectRecord, '应有 reject 审批记录');
  });

  await test('被驳回的提案调用 effectProposal 抛出异常', async () => {
    let threw = false;
    try {
      await proposalService.effectProposal(rejectedProposalId, '误操作管理员');
    } catch (e: any) {
      threw = true;
      assertIncludes(e.message, '需先通过审批', '错误信息应提示需先审批');
    }
    assertEq(threw, true, 'effectProposal 应该抛异常');
  });

  await test('驳回后线路完全没变：仍是4站4班', async () => {
    const activeStations = await routeStationRepo.count({
      where: { routeId: fixtures.route.id, isActive: true },
    });
    const activeTrips = await tripRepo.count({
      where: { routeId: fixtures.route.id, isActive: true },
    });
    assertEq(activeStations, 4, '驳回后站点数不变');
    assertEq(activeTrips, 4, '驳回后班次数不变');

    const aStation = await stationRepo.findOneBy({ id: fixtures.stations[0].id });
    assertEq(aStation?.isActive, true, 'A站仍活跃');

    const historyCount = await adjustmentHistoryRepo.count({ where: { routeId: fixtures.route.id } });
    assertEq(historyCount, 0, '驳回后不应有调整历史');
  });

  await test('再走另一条路：领导审批也驳回，同样不能生效', async () => {
    const p = await proposalService.createProposal({
      title: '领导驳回测试提案',
      type: 'change_trips',
      routeId: fixtures.route.id,
      description: '随便加点班次',
      adjustmentContent: { addedTrips: [{ departureTime: '05:00', direction: 'go', capacity: 10 }] },
      submitterName: '测试员',
      submitterDepartment: '测试科',
    }, CURRENT_YEAR);

    await proposalService.submitForReview(p.id, '审核员');
    await proposalService.departmentReview(p.id, {
      reviewerName: '审核员', opinion: '过', pass: true,
    });

    const leaderRejected = await proposalService.leaderApproval(p.id, {
      approverName: '王镇长',
      opinion: '5点太早了，驳回',
      pass: false,
    });
    assertEq(leaderRejected.status, 'rejected', '领导驳回状态正确');
    assertEq(leaderRejected.approvalOpinion, '5点太早了，驳回');

    let threw = false;
    try {
      await proposalService.effectProposal(p.id, 'xx');
    } catch {
      threw = true;
    }
    assertEq(threw, true, '领导驳回后 effect 也应抛异常');
  });
}

async function test_03_multiple_adjustments_history() {
  await test('第一次调整：撤销D村站点', async () => {
    const p1 = await proposalService.createProposal({
      title: '第一次：撤D村',
      type: 'remove_station',
      routeId: fixtures.route.id,
      description: '撤D村',
      adjustmentContent: { removedStations: [fixtures.stations[3].id] },
      submitterName: '调度员',
      submitterDepartment: '调度科',
    }, CURRENT_YEAR);

    await proposalService.submitForReview(p1.id, '审核员');
    await proposalService.departmentReview(p1.id, { reviewerName: '审核员', opinion: 'ok', pass: true });
    await proposalService.leaderApproval(p1.id, { approverName: '领导', opinion: 'ok', pass: true });
    await proposalService.effectProposal(p1.id, '管理员A');

    const count = await historyService.getRouteAdjustmentCount(fixtures.route.id);
    assertEq(count, 1, '第一次生效后有1条历史');
  });

  await test('第二次调整：新增班次 + 改线路走向', async () => {
    const p2 = await proposalService.createProposal({
      title: '第二次：新增班次并微调走向',
      type: 'change_route',
      routeId: fixtures.route.id,
      description: '走A-C-B顺序，新增一班',
      adjustmentContent: {
        newRoutePath: [fixtures.stations[0].id, fixtures.stations[2].id, fixtures.stations[1].id],
        addedTrips: [
          { departureTime: '07:10', direction: 'go', capacity: 45 },
          { departureTime: '17:30', direction: 'return', capacity: 45 },
        ],
      },
      submitterName: '调度员',
      submitterDepartment: '调度科',
    }, CURRENT_YEAR);

    await proposalService.submitForReview(p2.id, '审核员');
    await proposalService.departmentReview(p2.id, { reviewerName: '审核员', opinion: 'ok', pass: true });
    await proposalService.leaderApproval(p2.id, { approverName: '领导', opinion: 'ok', pass: true });
    await proposalService.effectProposal(p2.id, '管理员B');

    const count = await historyService.getRouteAdjustmentCount(fixtures.route.id);
    assertEq(count, 2, '第二次生效后有2条历史');
  });

  await test('调整历史有两条，内容各自独立、互不覆盖', async () => {
    const histories = await historyService.getHistories({ routeId: fixtures.route.id });
    assertEq(histories.length, 2, '总共2条历史');

    const first = histories.find(h => h.title === '第一次：撤D村');
    const second = histories.find(h => h.title === '第二次：新增班次并微调走向');
    assert.ok(first, '第一条历史存在');
    assert.ok(second, '第二条历史存在');

    assertEq(first?.type, 'remove_station', '第一条类型为撤站');
    assertEq(first?.operatorName, '管理员A');
    assertEq(first?.beforeAdjustment?.stations?.length, 4, '第一条 before 4站');
    assertEq(first?.afterAdjustment?.stations?.length, 3, '第一条 after 3站');
    assertEq(first?.beforeAdjustment?.trips?.length, 4, '第一条 before 4班');
    assertEq(first?.afterAdjustment?.trips?.length, 4, '第一条 after 还是4班（没加班次）');

    assertEq(second?.type, 'change_route', '第二条类型为改线');
    assertEq(second?.operatorName, '管理员B');
    assertEq(second?.beforeAdjustment?.stations?.length, 3, '第二条 before 3站（基于第一次结果）');
    assertEq(second?.afterAdjustment?.stations?.length, 3, '第二条 after 还是3站（重排）');
    assertEq(second?.beforeAdjustment?.trips?.length, 4, '第二条 before 4班');
    assertEq(second?.afterAdjustment?.trips?.length, 6, '第二条 after 6班（加了2个）');

    const firstBefore = first!.beforeAdjustment!.stations!.map(s => s.name);
    const firstAfter = first!.afterAdjustment!.stations!.map(s => s.name);
    assert.ok(firstBefore.includes('D村上车点'), '第一条before含D村');
    assert.ok(!firstAfter.includes('D村上车点'), '第一条after不含D村');

    const secondAfter = second!.afterAdjustment!.stations!.map(s => s.name);
    assertEq(secondAfter[0], 'A村上车点', '第二条after首站是A村');
    assertEq(secondAfter[1], 'C村上车点', '第二条after第二站是C村');
    assertEq(secondAfter[2], 'B村上车点', '第二条after第三站是B村');
  });

  await test('getAdjustmentTrend 返回两条，顺序按时间正序', async () => {
    const trend = await historyService.getAdjustmentTrend(fixtures.route.id);
    assertEq(trend.length, 2);
    assertEq(trend[0].title, '第一次：撤D村');
    assertEq(trend[1].title, '第二次：新增班次并微调走向');
    assert.ok(trend[0].adjustedAt <= trend[1].adjustedAt, '时间升序');
  });
}

async function test_04_remove_station_affected_students() {
  await test('撤C村站点：affectedStudents 应等于 C村(小学18+初中12)=30人', async () => {
    const cStation = fixtures.stations[2];
    const p = await proposalService.createProposal({
      title: '撤C村站点测试',
      type: 'remove_station',
      routeId: fixtures.route.id,
      description: '测试受影响学生数',
      adjustmentContent: { removedStations: [cStation.id] },
      submitterName: '测试员',
      submitterDepartment: '测试科',
    }, CURRENT_YEAR);

    assertEq(p.affectedStudents, 30, `C村学生数应为 18+12=30，实际 ${p.affectedStudents}`);
    assertIncludes(p.impactAnalysis || '', '撤站C村上车点，影响30名学生', '影响分析应含正确人数');
    assertIncludes(p.riskAssessment || '', 'C村上车点乘车学生较多', 'C村30人>10应触发风险提示');
  });

  await test('撤D村站点：affectedStudents = 小学8 + 初中5 = 13人', async () => {
    const dStation = fixtures.stations[3];
    const p = await proposalService.createProposal({
      title: '撤D村站点测试',
      type: 'remove_station',
      routeId: fixtures.route.id,
      description: '测试',
      adjustmentContent: { removedStations: [dStation.id] },
      submitterName: '测试员',
      submitterDepartment: '测试科',
    }, CURRENT_YEAR);

    assertEq(p.affectedStudents, 13, `D村应为 8+5=13，实际 ${p.affectedStudents}`);
    assertIncludes(p.impactAnalysis || '', '影响13名学生');
    assertIncludes(p.riskAssessment || '', 'D村上车点乘车学生较多', '13>10应也触发风险');
  });

  await test('同时撤C村+D村：affectedStudents = 30+13 = 43人', async () => {
    const p = await proposalService.createProposal({
      title: '同时撤C+D村',
      type: 'remove_station',
      routeId: fixtures.route.id,
      description: '批量撤站',
      adjustmentContent: { removedStations: [fixtures.stations[2].id, fixtures.stations[3].id] },
      submitterName: '测试员',
      submitterDepartment: '测试科',
    }, CURRENT_YEAR);

    assertEq(p.affectedStudents, 43, `两村合计应为 30+13=43，实际 ${p.affectedStudents}`);
  });

  await test('StationAnalysisService.calculateStationStudents 也能给出一致数字', async () => {
    const cResult = await stationAnalysisService.calculateStationStudents(fixtures.stations[2].id, CURRENT_YEAR);
    assertEq(cResult.villageName, 'C村');
    assertEq(cResult.totalStudentCount, 30, 'C村总学生数 小学18+初中12=30（与affectedStudents口径一致）');
    assertEq(cResult.totalBoardingCount, Math.floor(18*0.3) + Math.floor(12*0.3), 'C村住宿人数');
    assertEq(cResult.total, 30 - (Math.floor(18*0.3) + Math.floor(12*0.3)), 'C村乘车人数=总人数-住宿');

    const dResult = await stationAnalysisService.calculateStationStudents(fixtures.stations[3].id, CURRENT_YEAR);
    assertEq(dResult.villageName, 'D村');
    assertEq(dResult.totalStudentCount, 13, 'D村总学生数 小学8+初中5=13（与affectedStudents口径一致）');
    assertEq(dResult.totalBoardingCount, Math.floor(8*0.3) + Math.floor(5*0.3), 'D村住宿人数');
  });

  await test('新增站点提案也能算出覆盖学生数', async () => {
    const newVillage = await villageRepo.save({
      name: 'E村', code: 'E005', townId: fixtures.town.id, distanceFromTown: 10,
    });
    await studentSourceRepo.save([
      { villageId: newVillage.id, schoolStageId: fixtures.schoolStages[0].id, year: CURRENT_YEAR, studentCount: 22, boardingCount: 0 },
      { villageId: newVillage.id, schoolStageId: fixtures.schoolStages[1].id, year: CURRENT_YEAR, studentCount: 11, boardingCount: 0 },
    ]);
    const newStation = await stationRepo.save({
      name: 'E村上车点', code: 'ST-E', villageId: newVillage.id, capacity: 30, isActive: true,
    });

    const p = await proposalService.createProposal({
      title: '新增E村站',
      type: 'add_station',
      routeId: fixtures.route.id,
      description: '加站',
      adjustmentContent: {
        addedStations: [{ stationId: newStation.id, sequence: 5, distanceFromStart: 10 }],
      },
      submitterName: '测试员',
      submitterDepartment: '测试科',
    }, CURRENT_YEAR);

    assertEq(p.affectedStudents, 33, `新增E村覆盖 22+11=33，实际 ${p.affectedStudents}`);
    assertIncludes(p.impactAnalysis || '', '可覆盖33名学生');
  });
}

runAllTests().catch(err => {
  console.error('测试运行异常:', err);
  destroyTestDB().finally(() => process.exit(1));
});
