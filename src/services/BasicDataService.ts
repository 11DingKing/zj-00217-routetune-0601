import { Repository } from 'typeorm';
import { AppDataSource } from '../data-source';
import { Town } from '../entities/Town';
import { Village } from '../entities/Village';
import { SchoolStage } from '../entities/SchoolStage';
import { Route } from '../entities/Route';
import { Station } from '../entities/Station';
import { RouteStation } from '../entities/RouteStation';
import { Trip, TripDirection } from '../entities/Trip';

export class BasicDataService {
  private townRepo: Repository<Town>;
  private villageRepo: Repository<Village>;
  private schoolStageRepo: Repository<SchoolStage>;
  private routeRepo: Repository<Route>;
  private stationRepo: Repository<Station>;
  private routeStationRepo: Repository<RouteStation>;
  private tripRepo: Repository<Trip>;

  constructor() {
    this.townRepo = AppDataSource.getRepository(Town);
    this.villageRepo = AppDataSource.getRepository(Village);
    this.schoolStageRepo = AppDataSource.getRepository(SchoolStage);
    this.routeRepo = AppDataSource.getRepository(Route);
    this.stationRepo = AppDataSource.getRepository(Station);
    this.routeStationRepo = AppDataSource.getRepository(RouteStation);
    this.tripRepo = AppDataSource.getRepository(Trip);
  }

  async getTowns() {
    return this.townRepo.find({ relations: ['villages'] });
  }

  async getTown(id: number) {
    return this.townRepo.findOne({ where: { id }, relations: ['villages', 'routes'] });
  }

  async createTown(data: { name: string; code?: string }) {
    const town = this.townRepo.create(data);
    return this.townRepo.save(town);
  }

  async getVillages(townId?: number) {
    const query = this.villageRepo.createQueryBuilder('v')
      .leftJoinAndSelect('v.town', 't')
      .leftJoinAndSelect('v.stations', 's');
    if (townId) {
      query.where('v.townId = :townId', { townId });
    }
    return query.getMany();
  }

  async getVillage(id: number) {
    return this.villageRepo.findOne({
      where: { id },
      relations: ['town', 'studentSources', 'stations']
    });
  }

  async createVillage(data: {
    name: string;
    code?: string;
    townId: number;
    distanceFromTown?: number;
  }) {
    const village = this.villageRepo.create(data);
    return this.villageRepo.save(village);
  }

  async getSchoolStages() {
    return this.schoolStageRepo.find();
  }

  async createSchoolStage(data: { name: string; code: string; description: string }) {
    const stage = this.schoolStageRepo.create(data);
    return this.schoolStageRepo.save(stage);
  }

  async getRoutes(townId?: number) {
    const query = this.routeRepo.createQueryBuilder('r')
      .leftJoinAndSelect('r.town', 't')
      .leftJoinAndSelect('r.routeStations', 'rs')
      .leftJoinAndSelect('rs.station', 's')
      .leftJoinAndSelect('r.trips', 'trips')
      .leftJoinAndSelect('r.adjustmentHistories', 'ah');
    if (townId) {
      query.where('r.townId = :townId', { townId });
    }
    query.orderBy('rs.sequence', 'ASC');
    query.addOrderBy('trips.departureTime', 'ASC');
    return query.getMany();
  }

  async getRoute(id: number) {
    return this.routeRepo.findOne({
      where: { id },
      relations: ['town', 'routeStations', 'routeStations.station', 'trips', 'adjustmentHistories']
    });
  }

  async createRoute(data: {
    name: string;
    code?: string;
    townId: number;
    startStation: string;
    endStation: string;
    totalDistance?: number;
    oneWayDuration?: number;
    schoolName?: string;
    remark?: string;
  }) {
    const route = this.routeRepo.create(data);
    return this.routeRepo.save(route);
  }

  async updateRoute(id: number, data: Partial<Route>) {
    const route = await this.routeRepo.findOneBy({ id });
    if (!route) throw new Error('线路不存在');
    Object.assign(route, data);
    route.updatedAt = new Date();
    return this.routeRepo.save(route);
  }

  async getStations(villageId?: number, townId?: number) {
    const query = this.stationRepo.createQueryBuilder('s')
      .leftJoinAndSelect('s.village', 'v')
      .leftJoinAndSelect('v.town', 't')
      .leftJoinAndSelect('s.routeStations', 'rs')
      .leftJoinAndSelect('rs.route', 'r');
    if (villageId) {
      query.where('s.villageId = :villageId', { villageId });
    }
    if (townId) {
      query.andWhere('t.id = :townId', { townId });
    }
    return query.getMany();
  }

  async getStation(id: number) {
    return this.stationRepo.findOne({
      where: { id },
      relations: ['village', 'village.town', 'routeStations', 'routeStations.route']
    });
  }

  async createStation(data: {
    name: string;
    code?: string;
    villageId: number;
    longitude?: number;
    latitude?: number;
    capacity?: number;
    address?: string;
    remark?: string;
  }) {
    const station = this.stationRepo.create(data);
    return this.stationRepo.save(station);
  }

  async updateStation(id: number, data: Partial<Station>) {
    const station = await this.stationRepo.findOneBy({ id });
    if (!station) throw new Error('站点不存在');
    Object.assign(station, data);
    return this.stationRepo.save(station);
  }

  async addRouteStation(data: {
    routeId: number;
    stationId: number;
    sequence: number;
    distanceFromStart?: number;
    estimatedArrivalTime?: number;
    remark?: string;
  }) {
    const existing = await this.routeStationRepo.findOne({
      where: { routeId: data.routeId, stationId: data.stationId }
    });
    if (existing) {
      Object.assign(existing, data);
      existing.isActive = true;
      return this.routeStationRepo.save(existing);
    }
    const rs = this.routeStationRepo.create(data);
    return this.routeStationRepo.save(rs);
  }

  async removeRouteStation(routeId: number, stationId: number) {
    const rs = await this.routeStationRepo.findOne({ where: { routeId, stationId } });
    if (rs) {
      rs.isActive = false;
      return this.routeStationRepo.save(rs);
    }
    return null;
  }

  async getTrips(routeId?: number) {
    const query = this.tripRepo.createQueryBuilder('t')
      .leftJoinAndSelect('t.route', 'r');
    if (routeId) {
      query.where('t.routeId = :routeId', { routeId });
    }
    query.orderBy('t.departureTime', 'ASC');
    return query.getMany();
  }

  async createTrip(data: {
    routeId: number;
    departureTime: string;
    arrivalTime?: string;
    direction?: TripDirection;
    capacity?: number;
    vehicleNumber?: string;
    driverName?: string;
    remark?: string;
  }) {
    const trip = this.tripRepo.create(data);
    return this.tripRepo.save(trip);
  }

  async updateTrip(id: number, data: Partial<Trip>) {
    const trip = await this.tripRepo.findOneBy({ id });
    if (!trip) throw new Error('班次不存在');
    Object.assign(trip, data);
    return this.tripRepo.save(trip);
  }

  async deleteTrip(id: number) {
    const trip = await this.tripRepo.findOneBy({ id });
    if (trip) {
      trip.isActive = false;
      return this.tripRepo.save(trip);
    }
    return null;
  }
}
