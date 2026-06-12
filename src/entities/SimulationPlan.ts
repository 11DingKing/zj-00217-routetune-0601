import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from 'typeorm';
import { Route } from './Route';
import { Town } from './Town';

export type SimulationStatus = 'draft' | 'simulated' | 'archived';

export interface SimulationAdjustment {
  removedStations?: {
    stationId: number;
    routeIds?: number[];
  }[];
  addedStations?: {
    stationId: number;
    routeId: number;
    sequence: number;
    distanceFromStart?: number;
    estimatedArrivalTime?: number;
    passengerEstimate?: number;
  }[];
  changedRoutes?: {
    routeId: number;
    newStationSequence?: number[];
    addedDistance?: number;
    addedDuration?: number;
  }[];
  capacityChanges?: {
    stationId: number;
    newCapacity: number;
  }[];
}

export interface StationPassengerDelta {
  stationId: number;
  stationName: string;
  beforePassengers: number;
  afterPassengers: number;
  delta: number;
  deltaPercent: number;
  beforeCapacity: number;
  afterCapacity: number;
  beforeOverloadRate: number;
  afterOverloadRate: number;
  overloadChange: number;
  isNewlyOverloaded: boolean;
  isRelieved: boolean;
  transferInFrom: { routeId: number; routeName: string; passengers: number }[];
  transferOutTo: { stationId: number; stationName: string; passengers: number }[];
}

export interface RouteDurationDelta {
  routeId: number;
  routeName: string;
  beforeDuration: number;
  afterDuration: number;
  delta: number;
  deltaPercent: number;
  beforeDistance: number;
  afterDistance: number;
  stationCountChange: number;
}

export interface SimulationResult {
  totalAffectedStations: number;
  totalAffectedRoutes: number;
  totalAffectedStudents: number;
  overloadedRelievedCount: number;
  newlyOverloadedCount: number;
  stationDeltas: StationPassengerDelta[];
  routeDeltas: RouteDurationDelta[];
  riskLevel: 'low' | 'medium' | 'high';
  summary: string;
}

@Entity()
export class SimulationPlan {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ nullable: true })
  description: string;

  @ManyToOne(() => Town, town => town.id)
  town: Town;

  @Column()
  townId: number;

  @Column({ type: 'simple-json' })
  adjustment: SimulationAdjustment;

  @Column({
    type: 'text',
    default: 'draft'
  })
  status: SimulationStatus;

  @Column({ type: 'simple-json', nullable: true })
  result: SimulationResult | null;

  @Column({ nullable: true })
  creatorName: string;

  @Column({ nullable: true })
  creatorDepartment: string;

  @Column({ type: 'int', default: 0 })
  year: number;

  @Column({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @Column({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
  updatedAt: Date;

  @Column({ type: 'datetime', nullable: true })
  simulatedAt: Date;
}
