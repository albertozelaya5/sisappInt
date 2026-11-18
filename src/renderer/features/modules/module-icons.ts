import {
  CodeXml,
  MessagesSquare,
  Network,
  PhoneCall,
  ScanSearch,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import type { ModuleId } from '@shared/contracts/modules';

export const MODULE_ICONS: Record<ModuleId, LucideIcon> = {
  general: Sparkles,
  coding: CodeXml,
  'screen-analyzer': ScanSearch,
  behavioral: MessagesSquare,
  'system-design': Network,
  'phone-screen': PhoneCall,
};
