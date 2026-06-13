import { Repository } from "typeorm";
import { AppDataSource } from "../data-source";
import { Proposal, ProposalStatus, ProposalType } from "../entities/Proposal";
import { ApprovalRecord } from "../entities/ApprovalRecord";
import { AdjustmentHistory } from "../entities/AdjustmentHistory";
import { Route } from "../entities/Route";
import { RouteStation } from "../entities/RouteStation";
import { Station } from "../entities/Station";
import { Trip } from "../entities/Trip";
import { ProposalEvaluationService } from "./ProposalEvaluationService";

export class ProposalService {
  private proposalRepo: Repository<Proposal>;
  private approvalRecordRepo: Repository<ApprovalRecord>;
  private adjustmentHistoryRepo: Repository<AdjustmentHistory>;
  private routeRepo: Repository<Route>;
  private routeStationRepo: Repository<RouteStation>;
  private tripRepo: Repository<Trip>;
  private stationRepo: Repository<Station>;
  private evaluationService: ProposalEvaluationService;

  constructor() {
    this.proposalRepo = AppDataSource.getRepository(Proposal);
    this.approvalRecordRepo = AppDataSource.getRepository(ApprovalRecord);
    this.adjustmentHistoryRepo = AppDataSource.getRepository(AdjustmentHistory);
    this.routeRepo = AppDataSource.getRepository(Route);
    this.routeStationRepo = AppDataSource.getRepository(RouteStation);
    this.tripRepo = AppDataSource.getRepository(Trip);
    this.stationRepo = AppDataSource.getRepository(Station);
    this.evaluationService = new ProposalEvaluationService();
  }

  async getProposals(params: {
    routeId?: number;
    status?: ProposalStatus;
    type?: ProposalType;
    townId?: number;
  }) {
    const query = this.proposalRepo
      .createQueryBuilder("p")
      .leftJoinAndSelect("p.route", "r")
      .leftJoinAndSelect("p.approvalRecords", "ar")
      .orderBy("p.submittedAt", "DESC");

    if (params.routeId) {
      query.andWhere("p.routeId = :routeId", { routeId: params.routeId });
    }
    if (params.status) {
      query.andWhere("p.status = :status", { status: params.status });
    }
    if (params.type) {
      query.andWhere("p.type = :type", { type: params.type });
    }
    if (params.townId) {
      query.andWhere("r.townId = :townId", { townId: params.townId });
    }

    return query.getMany();
  }

  async getProposal(id: number) {
    return this.proposalRepo.findOne({
      where: { id },
      relations: ["route", "approvalRecords", "route.routeStations"],
    });
  }

  async createProposal(
    data: {
      title: string;
      type: ProposalType;
      routeId: number;
      description: string;
      adjustmentContent: Proposal["adjustmentContent"];
      submitterName: string;
      submitterDepartment: string;
    },
    currentYear: number,
  ) {
    const proposal = this.proposalRepo.create({
      ...data,
      status: "pending_review",
    });

    const evaluation = await this.evaluationService.evaluateProposal(
      proposal,
      currentYear,
    );
    proposal.affectedStudents = evaluation.affectedStudents;
    proposal.durationChange = evaluation.durationChange;
    proposal.distanceChange = evaluation.distanceChange;
    proposal.impactAnalysis = evaluation.impactAnalysis;
    proposal.riskAssessment = evaluation.riskAssessment;

    const saved = await this.proposalRepo.save(proposal);

    await this.approvalRecordRepo.save({
      proposalId: saved.id,
      action: "submit",
      role: "department_reviewer",
      operatorName: data.submitterName,
      operatorDepartment: data.submitterDepartment,
      opinion: "提交提案",
      remark: "系统自动记录",
    });

    return saved;
  }

  async updateProposal(
    id: number,
    data: Partial<Proposal>,
    currentYear: number,
  ) {
    const proposal = await this.proposalRepo.findOneBy({ id });
    if (!proposal) throw new Error("提案不存在");

    if (proposal.status !== "pending_review") {
      throw new Error("提案已进入审批流程，无法修改");
    }

    Object.assign(proposal, data);

    if (data.adjustmentContent || data.type) {
      const evaluation = await this.evaluationService.evaluateProposal(
        proposal,
        currentYear,
      );
      proposal.affectedStudents = evaluation.affectedStudents;
      proposal.durationChange = evaluation.durationChange;
      proposal.distanceChange = evaluation.distanceChange;
      proposal.impactAnalysis = evaluation.impactAnalysis;
      proposal.riskAssessment = evaluation.riskAssessment;
    }

    return this.proposalRepo.save(proposal);
  }

  async submitForReview(id: number, reviewerName: string) {
    const proposal = await this.proposalRepo.findOneBy({ id });
    if (!proposal) throw new Error("提案不存在");
    if (proposal.status !== "pending_review") throw new Error("提案状态不正确");

    proposal.status = "reviewing";
    proposal.reviewerName = reviewerName;
    await this.proposalRepo.save(proposal);

    await this.approvalRecordRepo.save({
      proposalId: id,
      action: "submit",
      role: "department_reviewer",
      operatorName: reviewerName,
      opinion: "提交科室初审",
    });

    return proposal;
  }

  async departmentReview(
    id: number,
    data: {
      reviewerName: string;
      opinion: string;
      pass: boolean;
    },
  ) {
    const proposal = await this.proposalRepo.findOneBy({ id });
    if (!proposal) throw new Error("提案不存在");
    if (!["reviewing", "pending_review"].includes(proposal.status)) {
      throw new Error("提案状态不正确");
    }

    if (data.pass) {
      proposal.status = "pending_approval";
      proposal.reviewOpinion = data.opinion;
      proposal.reviewedAt = new Date();
    } else {
      proposal.status = "rejected";
      proposal.reviewOpinion = data.opinion;
      proposal.rejectedAt = new Date();
    }
    proposal.reviewerName = data.reviewerName;
    await this.proposalRepo.save(proposal);

    await this.approvalRecordRepo.save({
      proposalId: id,
      action: data.pass ? "review" : "reject",
      role: "department_reviewer",
      operatorName: data.reviewerName,
      opinion: data.opinion,
    });

    return proposal;
  }

  async leaderApproval(
    id: number,
    data: {
      approverName: string;
      opinion: string;
      pass: boolean;
    },
  ) {
    const proposal = await this.proposalRepo.findOneBy({ id });
    if (!proposal) throw new Error("提案不存在");
    if (proposal.status !== "pending_approval")
      throw new Error("提案状态不正确");

    if (data.pass) {
      proposal.status = "approved";
      proposal.approvalOpinion = data.opinion;
      proposal.approvedAt = new Date();
    } else {
      proposal.status = "rejected";
      proposal.approvalOpinion = data.opinion;
      proposal.rejectedAt = new Date();
    }
    proposal.approverName = data.approverName;
    await this.proposalRepo.save(proposal);

    await this.approvalRecordRepo.save({
      proposalId: id,
      action: data.pass ? "approve" : "reject",
      role: "leader",
      operatorName: data.approverName,
      opinion: data.opinion,
    });

    return proposal;
  }

  async effectProposal(id: number, operatorName: string) {
    const proposal = await this.proposalRepo.findOneBy({ id });
    if (!proposal) throw new Error("提案不存在");
    if (proposal.status !== "approved")
      throw new Error("提案需先通过审批才能生效");

    const queryRunner = AppDataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const beforeAdjustment = await this.captureRouteState(proposal.routeId);

      await this.applyProposalAdjustments(proposal);

      proposal.status = "effective";
      proposal.effectiveAt = new Date();
      await this.proposalRepo.save(proposal);

      const afterAdjustment = await this.captureRouteState(proposal.routeId);

      const history = this.adjustmentHistoryRepo.create({
        routeId: proposal.routeId,
        proposalId: proposal.id,
        title: proposal.title,
        type: proposal.type,
        description: proposal.description,
        beforeAdjustment,
        afterAdjustment,
        affectedStudents: proposal.affectedStudents,
        durationChange: proposal.durationChange,
        distanceChange: proposal.distanceChange,
        operatorName,
      });
      await this.adjustmentHistoryRepo.save(history);

      await this.approvalRecordRepo.save({
        proposalId: id,
        action: "effect",
        role: "leader",
        operatorName,
        opinion: "提案生效",
      });

      await queryRunner.commitTransaction();
      return { proposal, history };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  private async captureRouteState(routeId: number) {
    const route = await this.routeRepo.findOne({
      where: { id: routeId },
    });
    const routeStations = await this.routeStationRepo.find({
      where: { routeId, isActive: true },
      relations: ["station"],
      order: { sequence: "ASC" },
    });
    const trips = await this.tripRepo.find({
      where: { routeId, isActive: true },
      order: { departureTime: "ASC" },
    });

    return {
      stations: routeStations.map((rs) => ({
        id: rs.stationId,
        name: rs.station.name,
        sequence: rs.sequence,
      })),
      trips: trips.map((t) => ({
        id: t.id,
        departureTime: t.departureTime,
        direction: t.direction,
      })),
      totalDistance: route?.totalDistance || 0,
      oneWayDuration: route?.oneWayDuration || 0,
    };
  }

  private async applyProposalAdjustments(proposal: Proposal) {
    const route = await this.routeRepo.findOneBy({ id: proposal.routeId });
    if (!route) throw new Error("线路不存在");

    const content = proposal.adjustmentContent || {};

    switch (proposal.type) {
      case "remove_station":
        if (content.removedStations) {
          for (const stationId of content.removedStations) {
            const rs = await this.routeStationRepo.findOne({
              where: { routeId: proposal.routeId, stationId },
            });
            if (rs) {
              rs.isActive = false;
              await this.routeStationRepo.save(rs);
            }
            const station = await this.stationRepo.findOneBy({ id: stationId });
            if (station) {
              station.isActive = false;
              await this.stationRepo.save(station);
            }
          }
        }
        break;

      case "add_station":
        if (content.addedStations) {
          for (const addStation of content.addedStations) {
            const existing = await this.routeStationRepo.findOne({
              where: {
                routeId: proposal.routeId,
                stationId: addStation.stationId,
              },
            });
            if (existing) {
              existing.isActive = true;
              existing.sequence = addStation.sequence;
              existing.distanceFromStart = addStation.distanceFromStart;
              await this.routeStationRepo.save(existing);
            } else {
              const newRs = this.routeStationRepo.create({
                routeId: proposal.routeId,
                stationId: addStation.stationId,
                sequence: addStation.sequence,
                distanceFromStart: addStation.distanceFromStart,
                isActive: true,
              });
              await this.routeStationRepo.save(newRs);
            }
            const station = await this.stationRepo.findOneBy({
              id: addStation.stationId,
            });
            if (station) {
              station.isActive = true;
              await this.stationRepo.save(station);
            }
          }
        }
        break;

      case "change_route":
        if (content.newRoutePath) {
          const existingStations = await this.routeStationRepo.find({
            where: { routeId: proposal.routeId },
          });
          for (const rs of existingStations) {
            rs.isActive = false;
            await this.routeStationRepo.save(rs);
          }
          for (let i = 0; i < content.newRoutePath.length; i++) {
            const stationId = content.newRoutePath[i];
            const newRs = this.routeStationRepo.create({
              routeId: proposal.routeId,
              stationId,
              sequence: i + 1,
              distanceFromStart: i * 2,
              isActive: true,
            });
            await this.routeStationRepo.save(newRs);
          }
        }
        break;

      case "change_trips":
        break;
    }

    if (content.removedTrips) {
      for (const tripId of content.removedTrips) {
        const trip = await this.tripRepo.findOneBy({ id: tripId });
        if (trip) {
          trip.isActive = false;
          await this.tripRepo.save(trip);
        }
      }
    }
    if (content.addedTrips) {
      for (const addTrip of content.addedTrips) {
        const newTrip = this.tripRepo.create({
          routeId: proposal.routeId,
          departureTime: addTrip.departureTime,
          direction: addTrip.direction as any,
          capacity: addTrip.capacity,
          isActive: true,
        });
        await this.tripRepo.save(newTrip);
      }
    }

    if (proposal.distanceChange) {
      route.totalDistance =
        (route.totalDistance || 0) + proposal.distanceChange;
    }
    if (proposal.durationChange) {
      route.oneWayDuration =
        (route.oneWayDuration || 0) + proposal.durationChange;
    }
    route.updatedAt = new Date();
    await this.routeRepo.save(route);

    const routeStations = await this.routeStationRepo.find({
      where: { routeId: proposal.routeId, isActive: true },
      order: { sequence: "ASC" },
    });
    if (routeStations.length > 0) {
      const first = await this.stationRepo.findOneBy({
        id: routeStations[0].stationId,
      });
      const last = await this.stationRepo.findOneBy({
        id: routeStations[routeStations.length - 1].stationId,
      });
      if (first) route.startStation = first.name;
      if (last) route.endStation = last.name;
      await this.routeRepo.save(route);
    }
  }

  async deleteProposal(id: number) {
    const proposal = await this.proposalRepo.findOneBy({ id });
    if (!proposal) throw new Error("提案不存在");

    if (!["pending_review", "rejected"].includes(proposal.status)) {
      throw new Error("提案已进入审批流程，无法删除");
    }

    await this.approvalRecordRepo.delete({ proposalId: id });
    return this.proposalRepo.delete(id);
  }
}
