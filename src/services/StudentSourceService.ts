import { Repository } from "typeorm";
import { AppDataSource } from "../data-source";
import { StudentSource } from "../entities/StudentSource";
import { Village } from "../entities/Village";

export class StudentSourceService {
  private studentSourceRepo: Repository<StudentSource>;
  private villageRepo: Repository<Village>;

  constructor() {
    this.studentSourceRepo = AppDataSource.getRepository(StudentSource);
    this.villageRepo = AppDataSource.getRepository(Village);
  }

  async getStudentSources(params: {
    townId?: number;
    villageId?: number;
    schoolStageId?: number;
    year?: number;
  }) {
    const query = this.studentSourceRepo
      .createQueryBuilder("ss")
      .leftJoinAndSelect("ss.village", "v")
      .leftJoinAndSelect("ss.schoolStage", "stage");

    if (params.villageId) {
      query.andWhere("ss.villageId = :villageId", {
        villageId: params.villageId,
      });
    }
    if (params.schoolStageId) {
      query.andWhere("ss.schoolStageId = :schoolStageId", {
        schoolStageId: params.schoolStageId,
      });
    }
    if (params.year) {
      query.andWhere("ss.year = :year", { year: params.year });
    }
    if (params.townId) {
      query.andWhere("v.townId = :townId", { townId: params.townId });
    }

    return query.getMany();
  }

  async getStudentSourceByVillageAndYear(villageId: number, year: number) {
    return this.studentSourceRepo.find({
      where: { villageId, year },
      relations: ["schoolStage"],
    });
  }

  async createStudentSource(data: {
    villageId: number;
    schoolStageId: number;
    year: number;
    studentCount: number;
    boardingCount?: number;
    remark?: string;
  }) {
    const existing = await this.studentSourceRepo.findOne({
      where: {
        villageId: data.villageId,
        schoolStageId: data.schoolStageId,
        year: data.year,
      },
    });

    if (existing) {
      existing.studentCount = data.studentCount;
      existing.boardingCount = data.boardingCount || 0;
      existing.remark = data.remark || "";
      existing.updatedAt = new Date();
      return this.studentSourceRepo.save(existing);
    }

    const source = this.studentSourceRepo.create(data);
    return this.studentSourceRepo.save(source);
  }

  async updateStudentSource(id: number, data: Partial<StudentSource>) {
    const source = await this.studentSourceRepo.findOneBy({ id });
    if (!source) throw new Error("生源数据不存在");

    Object.assign(source, data);
    source.updatedAt = new Date();
    return this.studentSourceRepo.save(source);
  }

  async deleteStudentSource(id: number) {
    return this.studentSourceRepo.delete(id);
  }

  async calculateGrowthRate(villageId: number, schoolStageId: number) {
    const sources = await this.studentSourceRepo.find({
      where: { villageId, schoolStageId },
      order: { year: "ASC" },
    });

    if (sources.length < 2) return [];

    const result: { year: number; growthRate: number }[] = [];
    for (let i = 1; i < sources.length; i++) {
      const prev = sources[i - 1];
      const curr = sources[i];
      const growthRate =
        prev.studentCount > 0
          ? ((curr.studentCount - prev.studentCount) / prev.studentCount) * 100
          : 0;
      result.push({ year: curr.year, growthRate });
      curr.growthRate = growthRate;
      await this.studentSourceRepo.save(curr);
    }

    return result;
  }

  async getYearlyTrend(villageId: number, schoolStageId: number) {
    const sources = await this.studentSourceRepo.find({
      where: { villageId, schoolStageId },
      order: { year: "ASC" },
    });

    return sources.map((s, i) => {
      let growthRate: number | null = null;
      if (i > 0) {
        const prev = sources[i - 1];
        growthRate =
          prev.studentCount > 0
            ? ((s.studentCount - prev.studentCount) / prev.studentCount) * 100
            : 0;
      }
      return {
        year: s.year,
        studentCount: s.studentCount,
        growthRate,
      };
    });
  }

  async batchCreate(
    data: {
      villageId: number;
      schoolStageId: number;
      year: number;
      studentCount: number;
      boardingCount?: number;
    }[],
  ) {
    const result = [];
    for (const item of data) {
      result.push(await this.createStudentSource(item));
    }
    return result;
  }
}
