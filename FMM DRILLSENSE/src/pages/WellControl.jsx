import db from "@/lib/db";

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import NoConnectionGate from "@/components/NoConnectionGate";

import { useLiveData } from "@/lib/LiveDataContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import {
  ShieldAlert, Clock, CheckCircle, Bell, Phone, Radio,
  ClipboardList, AlertTriangle, Sliders, TrendingUp,
  Wind, Activity, ShieldCheck
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import GuidedKickPrevention from "@/components/wellcontrol/GuidedKickPrevention";
import SetpointsPanel from "@/components/monitor/SetpointsPanel";

