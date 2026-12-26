import re


PROJECTS = frozenset({
    "cohortdefinition", "conceptset", "pathway-analysis", "cohort-characterization",
    "ir", "estimation", "prediction", "reusable", "feature-analysis", "feasibility",
})
READ_METHODS = {"GET", "HEAD"}

# Jersey has a handful of legacy GET routes that create designs or change executions.
GET_COPIES = PROJECTS - {"conceptset", "pathway-analysis", "cohort-characterization", "reusable"}
POST_COPIES = {"pathway-analysis", "cohort-characterization", "reusable"}
IMPORTS = {"pathway-analysis", "cohort-characterization", "estimation", "prediction"}
GENERATION_PROJECTS = {"pathway-analysis", "cohort-characterization", "estimation", "prediction"}
PROJECT_ID = r"[1-9][0-9]{0,18}"
KEY = r"[\w.-]+"


def resource_id(value):
    return int(value) if re.fullmatch(PROJECT_ID, str(value)) and int(value) <= 2**63 - 1 else None


# POST also powers normal Atlas searches, diagnostics, reporting and exports.
READ_POST = re.compile(
    rf"(?:vocabulary/(?:{KEY}/)?(?:search|lookup/(?:identifiers(?:/ancestors)?|"
    rf"sourcecodes|mapped|recommended)|commonAncestors|resolveConceptSetExpression|"
    rf"included-concepts/count|conceptSetExpressionSQL|descendantofancestor|relatedconcepts|"
    rf"related-standard|compare(?:-arbitrary)?|optimize)"
    rf"|cdmresults/{KEY}/conceptRecordCount"
    rf"|cohortresults/{KEY}/(?:exposurecohortrates|timetoevent|predictors)"
    rf"|cohortdefinition/(?:sql|checkV2|printfriendly/(?:cohort|conceptsets))"
    rf"|cohort-characterization/generation/{PROJECT_ID}/result(?:/export)?"
    rf"|conceptset/exportlist|ir/sql|sqlrender/translate)"
)


def project_action(method, collection, suffix):
    """Classify a route using the installed WebAPI's design endpoints."""
    identifier, _, subpath = suffix.partition("/")
    project_id = resource_id(identifier)
    if not project_id and subpath and re.fullmatch(r"[+-]?[0-9]+", identifier):
        if subpath.split("/")[0] in {"copy", "generate", "cancel", "execute"}:
            return "denied", None
    if (
        method == "POST" and (
            not suffix
            or (project_id and not subpath and collection in POST_COPIES)
            or (suffix == "import" and collection in IMPORTS)
            or (suffix == "design" and collection == "ir")
        )
        or method == "GET" and project_id and subpath == "copy" and collection in GET_COPIES
        or method == "PUT" and (
            (not suffix and collection == "feasibility")
            or (project_id and re.fullmatch(rf"version/{PROJECT_ID}/createAsset", subpath))
        )
    ):
        return "create", project_id
    if project_id and (
        method in {"GET", "HEAD"} and (
            (collection == "cohortdefinition" and re.fullmatch(rf"(?:generate|cancel)/{KEY}", subpath))
            or (collection == "ir" and re.fullmatch(rf"execute/{KEY}", subpath))
            or (collection == "feasibility" and re.fullmatch(rf"generate/{KEY}", subpath))
        )
        or method == "POST" and (
            subpath == "tag"
            or (collection in GENERATION_PROJECTS and re.fullmatch(rf"generation/{KEY}", subpath))
        )
        or method == "PUT" and (
            not subpath
            or re.fullmatch(rf"version/{PROJECT_ID}", subpath)
            or (collection == "conceptset" and subpath in {"items", "annotation"})
        )
    ):
        return "edit", project_id
    if method == "DELETE" and project_id and (
        not subpath
        or re.fullmatch(rf"(?:version|tag)/{PROJECT_ID}", subpath)
        or (collection == "conceptset" and re.fullmatch(rf"annotation/{PROJECT_ID}", subpath))
        or (collection in GENERATION_PROJECTS and re.fullmatch(rf"generation/{KEY}", subpath))
        or (collection in {"ir", "feasibility"} and re.fullmatch(rf"(?:execute|info)/{KEY}", subpath))
    ):
        return "delete", project_id
    if method in READ_METHODS or method == "POST" and suffix in {"check", "byTags"}:
        return "read", None
    return "denied", None
