import { useState } from 'react';
import { Button } from '@renderer/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@renderer/components/ui/dialog';
import { Input } from '@renderer/components/ui/input';
import { Label } from '@renderer/components/ui/label';
import {
  PHONE_SCREEN_FORMATS,
  PHONE_SCREEN_SENIORITIES,
  PHONE_SCREEN_TARGET_MINUTES,
  type InterviewDetails,
} from '@shared/contracts/interview-sessions';

type PhoneScreenDetails = Extract<InterviewDetails, { kind: 'phone-screen' }>;

interface ScreenSetupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStart: (details: PhoneScreenDetails) => void;
}

/** Configuration for a new practice screen: role, company, format, seniority, duration. */
export function ScreenSetupDialog({ open, onOpenChange, onStart }: ScreenSetupDialogProps) {
  const [role, setRole] = useState('');
  const [company, setCompany] = useState('');
  const [format, setFormat] = useState<PhoneScreenDetails['format']>('mixed');
  const [seniority, setSeniority] = useState<PhoneScreenDetails['seniority']>('mid');
  const [targetMinutes, setTargetMinutes] = useState<PhoneScreenDetails['targetMinutes']>(15);

  const canStart = role.trim() !== '';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid gap-4">
        <DialogHeader>
          <DialogTitle>Start a practice screen</DialogTitle>
          <DialogDescription>
            Questions and pacing come from the interviewer. Set up the role and duration first.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="phone-screen-role">Role</Label>
            <Input
              id="phone-screen-role"
              placeholder="e.g. Frontend Developer"
              value={role}
              onChange={(event) => {
                setRole(event.target.value);
              }}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="phone-screen-company">Company (optional)</Label>
            <Input
              id="phone-screen-company"
              placeholder="If you know the name"
              value={company}
              onChange={(event) => {
                setCompany(event.target.value);
              }}
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="phone-screen-format">Format</Label>
              <select
                id="phone-screen-format"
                value={format}
                onChange={(event) => {
                  const value = event.target.value;
                  if (PHONE_SCREEN_FORMATS.includes(value as PhoneScreenDetails['format'])) {
                    setFormat(value as PhoneScreenDetails['format']);
                  }
                }}
                className="h-8 rounded-md border border-input bg-background px-2 text-xs"
              >
                {PHONE_SCREEN_FORMATS.map((option) => (
                  <option key={option} value={option}>
                    {option === 'mixed'
                      ? 'Mixed (recruiter + technical)'
                      : option.charAt(0).toUpperCase() + option.slice(1)}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="phone-screen-seniority">Seniority</Label>
              <select
                id="phone-screen-seniority"
                value={seniority}
                onChange={(event) => {
                  const value = event.target.value;
                  if (PHONE_SCREEN_SENIORITIES.includes(value as PhoneScreenDetails['seniority'])) {
                    setSeniority(value as PhoneScreenDetails['seniority']);
                  }
                }}
                className="h-8 rounded-md border border-input bg-background px-2 text-xs"
              >
                {PHONE_SCREEN_SENIORITIES.map((option) => (
                  <option key={option} value={option}>
                    {option.charAt(0).toUpperCase() + option.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="phone-screen-target-minutes">Target length</Label>
            <select
              id="phone-screen-target-minutes"
              value={targetMinutes}
              onChange={(event) => {
                const value = Number.parseInt(event.target.value, 10);
                if (
                  PHONE_SCREEN_TARGET_MINUTES.includes(value as PhoneScreenDetails['targetMinutes'])
                ) {
                  setTargetMinutes(value as PhoneScreenDetails['targetMinutes']);
                }
              }}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              {PHONE_SCREEN_TARGET_MINUTES.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {String(minutes)} min
                </option>
              ))}
            </select>
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            Cancel
          </Button>
          <Button
            disabled={!canStart}
            onClick={() => {
              onStart({
                kind: 'phone-screen',
                role: role.trim(),
                company: company.trim(),
                format,
                seniority,
                targetMinutes,
              });
            }}
          >
            Start screen
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
