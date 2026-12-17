import { mountExamples } from "./ui/examples";
import { mountSculpture } from "./ui/sculpture";
import { mountRefraction } from "./ui/refraction";
import { mountWorksheet } from "./ui/worksheet";
import { mountCourses } from "./ui/courses";
import { mountInquiry } from "./ui/inquiry";
import { mountDock } from "./ui/dock";
import { mountHighlights } from "./ui/glass";

if (document.querySelector("#compare")) mountWorksheet();
if (document.querySelector("#filters")) mountCourses();
mountExamples();
mountInquiry();
mountDock();
mountHighlights();

if (document.querySelector(".sculpture")) mountSculpture();
mountRefraction();
