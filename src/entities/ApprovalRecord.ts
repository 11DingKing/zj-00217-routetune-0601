import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from 'typeorm';
import { Proposal } from './Proposal';

export type ApprovalRole = 'department_reviewer' | 'leader';
export type ApprovalAction = 'submit' | 'review' | 'approve' | 'reject' | 'effect';

@Entity()
export class ApprovalRecord {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Proposal, proposal => proposal.approvalRecords)
  proposal: Proposal;

  @Column()
  proposalId: number;

  @Column({
    type: 'text'
  })
  action: ApprovalAction;

  @Column({
    type: 'text'
  })
  role: ApprovalRole;

  @Column()
  operatorName: string;

  @Column({ nullable: true })
  operatorDepartment: string;

  @Column({ type: 'text', nullable: true })
  opinion: string;

  @Column({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
  operatedAt: Date;

  @Column({ type: 'text', nullable: true })
  remark: string;
}
