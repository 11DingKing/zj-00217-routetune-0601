import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany } from 'typeorm';
import { Route } from './Route';
import { ApprovalRecord } from './ApprovalRecord';
import { Station } from './Station';

export type ProposalType = 'remove_station' | 'add_station' | 'change_route' | 'change_trips';
export type ProposalStatus = 'pending_review' | 'reviewing' | 'reviewed' | 'pending_approval' | 'approved' | 'rejected' | 'effective';

@Entity()
export class Proposal {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  title: string;

  @Column({
    type: 'text'
  })
  type: ProposalType;

  @ManyToOne(() => Route, route => route.proposals)
  route: Route;

  @Column()
  routeId: number;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'simple-json', nullable: true })
  adjustmentContent: {
    removedStations?: number[];
    addedStations?: {
      stationId: number;
      sequence: number;
      distanceFromStart: number;
    }[];
    newRoutePath?: number[];
    addedTrips?: {
      departureTime: string;
      direction: string;
      capacity: number;
    }[];
    removedTrips?: number[];
    stationCapacityChanges?: {
      stationId: number;
      capacity: number;
    }[];
  };

  @Column({ type: 'int', default: 0 })
  affectedStudents: number;

  @Column({ type: 'decimal', default: 0 })
  durationChange: number;

  @Column({ type: 'decimal', default: 0 })
  distanceChange: number;

  @Column({ type: 'text', nullable: true })
  impactAnalysis: string;

  @Column({ type: 'text', nullable: true })
  riskAssessment: string;

  @Column({
    type: 'text',
    default: 'pending_review'
  })
  status: ProposalStatus;

  @Column({ nullable: true })
  submitterName: string;

  @Column({ nullable: true })
  submitterDepartment: string;

  @Column({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
  submittedAt: Date;

  @Column({ nullable: true })
  reviewerName: string;

  @Column({ type: 'text', nullable: true })
  reviewOpinion: string;

  @Column({ type: 'datetime', nullable: true })
  reviewedAt: Date;

  @Column({ nullable: true })
  approverName: string;

  @Column({ type: 'text', nullable: true })
  approvalOpinion: string;

  @Column({ type: 'datetime', nullable: true })
  approvedAt: Date;

  @Column({ type: 'datetime', nullable: true })
  effectiveAt: Date;

  @Column({ type: 'datetime', nullable: true })
  rejectedAt: Date;

  @Column({ type: 'text', nullable: true })
  rejectReason: string;

  @OneToMany(() => ApprovalRecord, record => record.proposal)
  approvalRecords: ApprovalRecord[];
}
