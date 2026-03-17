sap.ui.define([
		"sap/ui/model/Filter",
		"sap/ui/model/FilterOperator",
		"sap/ui/model/FilterType",
		"sap/ui/core/Fragment",
		"sap/ui/model/Sorter",
		"sap/ui/model/json/JSONModel",
		"./services",
		"./appconstant",
		"./configuration",
		"./dataformatter",
		"sap/m/Dialog",
		"sap/m/Text"
	], function (Filter, FilterOperator, FilterType, Fragment, Sorter, JSONModel, Services, AppConstant, Config, Formatter, Dialog, Text) {
		"use strict";
		var utility = ("nus.edu.sg.cwsnedapwrequest.utils.utility", {
			_fnAppModelGetProperty: function (component, sPath) {
				return component.AppModel.getProperty(sPath) ? component.AppModel.getProperty(sPath) : "";
			},
			_fnAppModelSetProperty: function (component, sPath, sValue) {
				return component.AppModel.setProperty(sPath, sValue);
			},
			_fnFilterCreation: function (component) {
				component._mFilters = {
					"Draft": [new Filter("REQUEST_STATUS", FilterOperator.EQ, '31')],
					"RejReq": [],
					"Process": [],
					"Post": [],
					"All": []
				};
				var aRejectedList = component.AppModel.getProperty("/statusConfigDetails");
				if (aRejectedList instanceof Array) {
					aRejectedList.forEach(function (oValue) {
						if (oValue.STATUS_ALIAS.indexOf("Reject") !== -1) {
							component._mFilters.RejReq.push(new Filter(
								"REQUEST_STATUS", FilterOperator.EQ, oValue.STATUS_CODE));
						}

						if (oValue.STATUS_ALIAS.indexOf("Pending") !== -1 || oValue.STATUS_ALIAS.indexOf("Completed") !== -1 || oValue.STATUS_ALIAS.indexOf(
								"Transferred") !== -1 || oValue.STATUS_ALIAS.indexOf("In Progress") !== -1 || oValue.STATUS_ALIAS.indexOf("Cancelled") !== -1 ||
							oValue.STATUS_ALIAS.indexOf("Suspended") !== -1 || oValue.STATUS_ALIAS.indexOf("Completed") !== -1 || oValue.STATUS_ALIAS.indexOf(
								"Completed") !== -1) {
							component._mFilters.Process.push(new Filter(
								"REQUEST_STATUS", FilterOperator.EQ, oValue.STATUS_CODE));
						}
						if (oValue.STATUS_ALIAS.indexOf("Posted") !== -1) {
							component._mFilters.Post.push(new Filter(
								"REQUEST_STATUS", FilterOperator.EQ, oValue.STATUS_CODE));
						}

					});

				}
			},
			_assignTokenAndUserInfo: function (oRetData, component) {
				component.AppModel.setProperty("/token", oRetData.token);
				// component.AppModel.setProperty("/loggedInUserInfo", oRetData.userDetails[0]);
				component.AppModel.setProperty("/loggedInUserStfNumber", oRetData.staffInfo.primaryAssignment.STF_NUMBER);
				component.AppModel.setProperty("/loggedInUserSfStfNumber", oRetData.staffInfo.primaryAssignment.SF_STF_NUMBER);
				//to incorporate primary and secondary assignments(concurrent case ULU and FDLUs)	
				component.AppModel.setProperty("/primaryAssigment", oRetData.staffInfo.primaryAssignment);
				component.AppModel.setProperty("/otherAssignments", oRetData.staffInfo.otherAssignments);
				component.AppModel.setProperty("/appMatrixAuth", (oRetData.staffInfo.approverMatrix) ? oRetData.staffInfo.approverMatrix : []);
				component.AppModel.setProperty("/staffInfo", oRetData.staffInfo);
				var sListUluFdluQuickView = oRetData.staffInfo.primaryAssignment.ULU_T.concat("(", oRetData.staffInfo.primaryAssignment.ULU_C).concat(
					")\n ", oRetData.staffInfo.primaryAssignment.FDLU_T).concat("(", oRetData.staffInfo.primaryAssignment.FDLU_C).concat(")", "");

				//Concurrent Appointment assigned to the Staff
				for (var t = 0; t < oRetData.staffInfo.otherAssignments.length; t++) {
					var oOtherAssign = oRetData.staffInfo.otherAssignments[t];
					sListUluFdluQuickView = sListUluFdluQuickView.concat("\n\n", oOtherAssign.ULU_T).concat("(", oOtherAssign.ULU_C).concat(") / ",
						oOtherAssign.FDLU_T).concat("(", oOtherAssign.FDLU_C).concat(")", "");
				}
				component.AppModel.setProperty("/sClaimaintListUluFdlu", sListUluFdluQuickView);

				var oDashboardParameterModel = sap.ui.getCore().getModel("DashboardParameterModel");
				if (!oDashboardParameterModel) {
					// this._fnNavToDashboard(component);
				} else {
					var sRole = oDashboardParameterModel.getProperty("/role");
					var sKey = oDashboardParameterModel.getProperty("/key");
					if (oDashboardParameterModel.getProperty("/info")) {
						component.AppModel.setProperty("/oParameterNew", oDashboardParameterModel.getProperty("/info"));
						oDashboardParameterModel.setProperty("/info", "");
					}

					if (sRole === "CLMNT") {
						component.AppModel.setProperty("/userRole", "ESS");
					} else if (sRole === "CMASST") {
						component.AppModel.setProperty("/userRole", "CA");
					} else {
						if (!sRole && !component.viaClaimReport && !component.viaClaimofn) {
							this._fnNavToDashboard(component);
						}
					}

					var oComponentData = component.getOwnerComponent().getComponentData();

					if (sKey) {
						component.AppModel.setProperty("/iconTabBarSelectedKey", sKey);
					}
				}
				var isDeptAdmin = false,
					isOhrss = false; //Change -  CCEV3364
				if (oRetData && oRetData.staffInfo && oRetData.staffInfo.approverMatrix) {
					jQuery.sap.each(oRetData.staffInfo.approverMatrix, function (i, appElement) {
						if (appElement.STAFF_USER_GRP === component.getI18n("CwsRequest.User.DeptAdminAlias")) {
							isDeptAdmin = true;
						}
						//Begin of change - CCEV3364 - Workflow changes
						if (appElement.STAFF_USER_GRP === component.getI18n("CwsRequest.OHRSS") &&
							(appElement.PROCESS_CODE === component.getI18n("CwsRequest.ProcessCode.201") || appElement.PROCESS_CODE === component.getI18n(
								"CwsRequest.ProcessCode.202"))) {
							isOhrss = true;
						}
						// End of chagne - CCEV3364 - Workflow changes
					});
				}
				component.AppModel.setProperty("/isDepartmentAdmin", isDeptAdmin);
				//Begin of change - CCEV3364  - Workflow changes
				component.AppModel.setProperty("/isOhrss", isOhrss);
				// End of chagne - CCEV3364 - Workflow changes

				//Begin of change - CCEV3364  - Workflow changes
				// component.AppModel.setProperty("/userRole", (component.viaInbox === true) ? component.taskName : (isDeptAdmin) ? component.getI18n(
				// 	"CwsRequest.User.DeptAdminAlias") : component.getI18n("CwsRequest.User.StaffAlias"));
				component.AppModel.setProperty("/userRole", (component.viaInbox === true) ? component.taskName : (isOhrss) ? component.getI18n(
					"CwsRequest.OHRSS") : (isDeptAdmin) ? component.getI18n(
					"CwsRequest.User.DeptAdminAlias") : component.getI18n("CwsRequest.User.StaffAlias"));
				// End of chagne - CCEV3364 - Workflow changes
			},

			_fnNavToDashboard: function (component) {
				var oCrossAppNavigator = sap.ushell.Container.getService("CrossApplicationNavigation"); // get a handle on the global XAppNav service
				var hash = (oCrossAppNavigator && oCrossAppNavigator.hrefForExternal({
					target: {
						semanticObject: "cwsnedrequestscreen",
						action: "display"
					},
					params: {}
				})) || ""; // generate the Hash to display a Supplier
				oCrossAppNavigator.toExternal({
					target: {
						shellHash: hash
					}
				}); // navigate to Supplier application
			},

			_headerToken: function (component) {
				var token = component.AppModel.getProperty("/token");
				var oHeaders = {
					"Accept": "application/json",
					"Authorization": "Bearer" + " " + token,
					"AccessPoint": "A",
					"Content-Type": "application/json"
				};
				return oHeaders;
			},
			_rejStatusCount: function (component) {
				var userRole = component.AppModel.getProperty("/userRole");
				var aFilter = [];
				aFilter = this._fnEssRejReq(component);
				// if (userRole === 'CW_ESS') {
				// } else if (userRole === 'CA') {
				// 	aFilter = this._fnCARejReq(component);
				// }
				return aFilter;
			},
			_setInProcessCount: function (component) {
				var userRole = component.AppModel.getProperty("/userRole");
				var aFilter = [];
				// if (userRole === 'CW_ESS') {
				aFilter = this._fnEssProcess(component);
				// } else if (userRole === 'CA') {
				// 	aFilter = this._fnCAProcess(component);
				// }
				return aFilter;
			},
			_setPostedStatusCount: function (component) {
				var userRole = component.AppModel.getProperty("/userRole");
				var aFilter = [];
				aFilter = this._fnEssPost(component);

				// if (userRole === 'CW_ESS') {
				// } else if (userRole === 'CA') {
				// 	aFilter = this._fnCAPost(component);
				// }
				return aFilter;
			},

			_setWithdrawnCount: function (component) {
				var userRole = component.AppModel.getProperty("/userRole");
				var aFilter = [];
				aFilter = this._fnWithdrawn(component);
				return aFilter;
			},

			_setWithcloseCount: function (component) {
				var userRole = component.AppModel.getProperty("/userRole");
				var aFilter = [];
				aFilter = this._fnClosed(component);
				return aFilter;
			},

			_setDeleteCount: function (component) {
				var userRole = component.AppModel.getProperty("/userRole");
				var aFilter = [];
				aFilter = this._fnDelete(component);
				return aFilter;
			},

			_setPendReqStatusCount: function (component) {
				var userRole = component.AppModel.getProperty("/userRole");
				var aFilter = [];
				if (userRole === 'CA') {
					aFilter = this._fnCAPendReq(component);
				}
				return aFilter;
			},
			_handleIconTabBarSelect: function (component, sKey) {
				var userRole = component.AppModel.getProperty("/userRole");
				var aFilter = [];
				if ( /*userRole === 'CW_ESS' &&*/ sKey === 'RejReq') {
					aFilter = this._fnEssRejReq(component);
				}
				if ( /*userRole === 'CW_ESS' &&*/ sKey === 'Process') {
					aFilter = this._fnEssProcess(component);
				}

				if ( /*userRole === 'CW_ESS' &&*/ sKey === 'Post') {
					aFilter = this._fnEssPost(component);
				}
				if (sKey === 'Withdrawn') {
					aFilter = this._fnWithdrawn(component);
				}
				if (sKey === "ClosedReq") {
					aFilter = this._fnClosed(component);
				}

				if (sKey === "Deleted") {
					aFilter = this._fnDelete(component);
				}
				return aFilter;
			},
			retrieveNonDecimalCurrencies: function (component) {
				return new Promise((resolve, reject) => {
					var oClaimSrvModel = component.getComponentModel("CwsSrvModel"),
						aFilters = [];
					aFilters.push(new Filter("CONFIG_KEY", FilterOperator.EQ, "NON_DECIMAL_CURRENCY_LIST"),
						new Filter("PROCESS_CODE", FilterOperator.EQ, "200"));
					Services.readLookups("/AppConfigurations", oClaimSrvModel, component, aFilters,
						function (oData) {
							var aNonDecimalCurrencies = oData.results[0].CONFIG_VALUE.split(":");
							component.AppModel.setProperty("/aNonDecimalCurrencies", aNonDecimalCurrencies);
							resolve();
						}.bind(this));
				});
			},

			retrieveRequestTypes: function (component, isRetrieve, callBack) {
				var oClaimSrvModel = component.getComponentModel("CwsSrvModel");
				var type = component.AppModel.getProperty("/cwsRequest/createCWSRequest/TYPE");
				var that = this;
				Services.readLookups(Config.dbOperations.cwsAppConfigs, oClaimSrvModel, component, this._fnLookupFilter("REFERENCE_KEY", type),
					function (oData) {
						component.AppModel.setProperty("/requestTypes", oData.results);
						var selectedRequestType = component.AppModel.getProperty("/cwsRequest/createCWSRequest/REQUEST_TYPE");
						if (oData.results instanceof Array && oData.results.length > 0) {
							if (isRetrieve && selectedRequestType) { //Retrieved From Database
								jQuery.sap.each(oData.results, function (i, requestElement) {
									if (selectedRequestType === requestElement.CONFIG_KEY) {
										component.AppModel.setProperty("/requestTypes/" + i + "/isSelected", true);
										component.AppModel.setProperty("/cwsRequest/createCWSRequest/REQUEST_TYPE_DESC", requestElement.CONFIG_VALUE);
									}
								});
							} else { //Initial Load
								component.AppModel.setProperty("/cwsRequest/createCWSRequest/PROCESS_CODE", oData.results[0].REFERENCE_VALUE);
							}

							if (oData.results.length === 1) {
								component.AppModel.setProperty("/requestTypes/0/isSelectionEnabled", false);
							}
							that.initializeDependentLookups(component);

							callBack();
						}

					}.bind(this));
			},
			initializeDependentLookups: function (component) {
				this.retrieveSubTypes(component);
			},
			retrieveSubTypes: function (component) {
				var oClaimSrvModel = component.getComponentModel("CwsSrvModel");
				var requestType = component.AppModel.getProperty("/cwsRequest/createCWSRequest/REQUEST_TYPE");
				if (requestType) {
					var oType = component.AppModel.getProperty("/cwsRequest/createCWSRequest/MIGRATED");
					var oFilter = this._fnLookupFilter("REFERENCE_KEY", requestType + "_ST");
					if (oType === "MG")
						oFilter.push(new sap.ui.model.Filter("REFERENCE_KEY", FilterOperator.EQ, "INT_CWS_ST"));
					Services.readLookups(Config.dbOperations.cwsAppConfigs, oClaimSrvModel, component, oFilter,
						function (oData) {
							component.AppModel.setProperty("/subTypes", oData.results);
						}.bind(this));
				}
			},

			retrieveWaivers: function (component) {
				var oClaimSrvModel = component.getComponentModel("CwsSrvModel");
				Services.readLookups(Config.dbOperations.cwsAppConfigs, oClaimSrvModel, component, this._fnLookupFilter("REFERENCE_KEY", "WAIVER"),
					function (oData) {
						component.AppModel.setProperty("/waiverList", oData.results);
					}.bind(this));
			},
			retrieveTypes: function (component) {
				var oClaimSrvModel = component.getComponentModel("CwsSrvModel");
				Services.readLookups(Config.dbOperations.cwsAppConfigs, oClaimSrvModel, component, this._fnLookupFilter("REFERENCE_KEY", "TYPE"),
					function (oData) {
						component.AppModel.setProperty("/typesList", oData.results);
					}.bind(this));
			},
			retrieveRemunerationType: function (component, isRetrieve) {
				var oClaimSrvModel = component.getComponentModel("CwsSrvModel");
				Services.readLookups(Config.dbOperations.cwsAppConfigs, oClaimSrvModel, component, this._fnLookupFilter("REFERENCE_KEY",
						"REMUNERATION_TYPE"),
					function (oData) {
						component.AppModel.setProperty("/remunerationList", oData.results);
						/*	if (oData.results instanceof Array && oData.results.length > 0) {
								component.AppModel.setProperty("/cwsRequest/createCWSRequest/paymentList/0/REMUNERATION_TYPE", component.getI18n(
									"CwsRequest.Rmn.Monetary"));
							}*/
					}.bind(this));
			},
			retrieveAttachmentTypes: function (component) {
				var oClaimSrvModel = component.getComponentModel("CwsSrvModel");
				Services.readLookups(Config.dbOperations.cwsAppConfigs, oClaimSrvModel, component, this._fnLookupFilter("REFERENCE_KEY",
						"ATTACHMENT_TYPE"),
					function (oData) {
						component.AppModel.setProperty("/attachmentTypes", oData.results);
					}.bind(this));
			},
			retrieveLocations: function (component) {
				var oClaimSrvModel = component.getComponentModel("CwsSrvModel");
				Services.readLookups(Config.dbOperations.cwsAppConfigs, oClaimSrvModel, component, this._fnLookupFilter("REFERENCE_KEY",
						"LOCATION"),
					function (oData) {
						component.AppModel.setProperty("/locations", oData.results);
					}.bind(this));
			},
			retrieveWorkTypes: function (component) {
				var oClaimSrvModel = component.getComponentModel("CwsSrvModel");
				Services.readLookups(Config.dbOperations.cwsAppConfigs, oClaimSrvModel, component, this._fnLookupFilter("REFERENCE_KEY",
						"WORK_TYPE"),
					function (oData) {
						component.AppModel.setProperty("/workTypes", oData.results);
					}.bind(this));
			},

			retrieveUnitType: function (component) {
				var oClaimSrvModel = component.getComponentModel("CwsSrvModel");
				Services.readLookups(Config.dbOperations.cwsAppConfigs, oClaimSrvModel, component, this._fnLookupFilter("REFERENCE_KEY",
						"UNIT_TYPE"),
					function (oData) {
						component.AppModel.setProperty("/unitTypes", oData.results);
					}.bind(this));
			},

			retrieveLevyDetails: function (component, isRetrieve) {
				var oClaimSrvModel = component.getComponentModel("CwsSrvModel");
				var type = component.AppModel.getProperty("/cwsRequest/createCWSRequest/TYPE");
				Services.readLookups(Config.dbOperations.cwsAppConfigs, oClaimSrvModel, component, this._fnLookupFilter("REFERENCE_KEY", type +
						"_LEVY"),
					function (oData) {
						component.AppModel.setProperty("/levyList", oData.results);

						//Manage Retrieval Operation
						var propertyUsage = component.AppModel.getProperty("/cwsRequest/createCWSRequest/PROPERTY_USAGE");
						if (isRetrieve && propertyUsage) {
							jQuery.sap.each(oData.results, function (i, element) {
								if (propertyUsage === element.CONFIG_KEY) {
									component.AppModel.setProperty("/cwsRequest/createCWSRequest/LEVY_PERCENT", parseFloat(element.REFERENCE_VALUE));
								}
							});
						}
					}.bind(this));
			},
			retrieveStatusConfig: function (component) {
				return new Promise((resolve, reject) => {
					var oClaimSrvModel = component.getComponentModel("CwsSrvModel");
					Services.readLookups(Config.dbOperations.statusConfig, oClaimSrvModel, component, [],
						function (oData) {
							component.AppModel.setProperty("/statusConfigDetails", oData.results);
							resolve();
						}.bind(this));
				});
			},
			_fnLookupFilter: function (property, value) {
				var aFilter = [];
				aFilter.push(new sap.ui.model.Filter(property, FilterOperator.EQ, value));
				if (value === "EXsT") {
					var innerFilters = [
						new sap.ui.model.Filter("CONFIG_KEY", sap.ui.model.FilterOperator.EQ, "INT_CWS")
					];
					var combinedFilter = new sap.ui.model.Filter(innerFilters, false);
					aFilter.push(combinedFilter);
				}
				return aFilter;
			},
			_fnEssDraft: function (component) {
				var staffId = component.AppModel.getProperty("/loggedInUserStfNumber");
				var FDLU = component.AppModel.getProperty("/primaryAssigment/FDLU_C");
				var ULU = component.AppModel.getProperty("/primaryAssigment/ULU_C");
				var oRole = component.AppModel.getProperty("/userRole");
				var andFilter = [];
				var aFilter = [];
				var orFilter = [];
				orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '31'));
				orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '44')); // retract
				orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '45')); // Dept amdin
				orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '46'));
				// orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '49'));
				andFilter.push(new sap.ui.model.Filter("TYPE", FilterOperator.EQ, 'EXT'));
				andFilter.push(new sap.ui.model.Filter(orFilter, false));

				if (oRole === component.getI18n("CwsRequest.DepAdmin")) {
					var submittedByFilter = new Filter("SUBMITTED_BY", FilterOperator.EQ, staffId);
					var staffIdFilter = new Filter("STAFF_ID", FilterOperator.EQ, staffId);
					var FDLUFilter = new Filter("FDLU", FilterOperator.EQ, FDLU);
					var ULUFilter = new Filter("ULU", FilterOperator.EQ, ULU);
					var cFilter = new Filter([FDLUFilter, ULUFilter], true);
					var StaffBy = new Filter([submittedByFilter, staffIdFilter], false);
					andFilter.push(new sap.ui.model.Filter([cFilter, StaffBy], false));
				} else {
					var sFilter = new sap.ui.model.Filter([
						new sap.ui.model.Filter("SUBMITTED_BY", FilterOperator.EQ, staffId),
						new sap.ui.model.Filter("STAFF_ID", FilterOperator.EQ, staffId)
					], false);
					andFilter.push(new sap.ui.model.Filter(sFilter, false));
				}

				aFilter.push(new sap.ui.model.Filter(andFilter, true));
				return aFilter;
			},
			_fnEssRejReq: function (component) {
				var staffId = component.AppModel.getProperty("/loggedInUserStfNumber");
				var FDLU = component.AppModel.getProperty("/primaryAssigment/FDLU_C");
				var ULU = component.AppModel.getProperty("/primaryAssigment/ULU_C");
				var oRole = component.AppModel.getProperty("/userRole");
				var andFilter = [];
				var aFilter = [];
				var orFilter = [];
				orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '36'));
				orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '37'));
				orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '35'));
				andFilter.push(new sap.ui.model.Filter("TYPE", FilterOperator.EQ, 'EXT'));
				andFilter.push(new sap.ui.model.Filter(orFilter, false));
				if (oRole === component.getI18n("CwsRequest.DepAdmin")) {
					var submittedByFilter = new Filter("SUBMITTED_BY", FilterOperator.EQ, staffId);
					var staffIdFilter = new Filter("STAFF_ID", FilterOperator.EQ, staffId);
					var FDLUFilter = new Filter("FDLU", FilterOperator.EQ, FDLU);
					var ULUFilter = new Filter("ULU", FilterOperator.EQ, ULU);
					var cFilter = new Filter([FDLUFilter, ULUFilter], true);
					var StaffBy = new Filter([submittedByFilter, staffIdFilter], false);
					andFilter.push(new sap.ui.model.Filter([cFilter, StaffBy], false));
				} else {
					var sFilter = new sap.ui.model.Filter([
						new sap.ui.model.Filter("SUBMITTED_BY", FilterOperator.EQ, staffId),
						new sap.ui.model.Filter("STAFF_ID", FilterOperator.EQ, staffId)
					], false);
					andFilter.push(new sap.ui.model.Filter(sFilter, false));
				}
				aFilter.push(new sap.ui.model.Filter(andFilter, true));
				return aFilter;
			},
			_fnEssPost: function (component) {
				var staffId = component.AppModel.getProperty("/loggedInUserStfNumber");
				var FDLU = component.AppModel.getProperty("/primaryAssigment/FDLU_C");
				var ULU = component.AppModel.getProperty("/primaryAssigment/ULU_C");
				var oRole = component.AppModel.getProperty("/userRole");
				var andFilter = [];
				var aFilter = [];
				var orFilter = [];
				orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '38'));
				andFilter.push(new sap.ui.model.Filter("TO_DISPLAY", FilterOperator.EQ, 'Y'));
				andFilter.push(new sap.ui.model.Filter("TYPE", FilterOperator.EQ, 'EXT'));
				andFilter.push(new sap.ui.model.Filter(orFilter, false));

				var modifiedBy = new Filter("MODIFIED_BY", FilterOperator.EQ, staffId);
				var oMigratedC = new Filter("MIGRATED", FilterOperator.EQ, 'MC');
				var oMigratedG = new Filter("MIGRATED", FilterOperator.EQ, 'MG');
				var orMigrate = new Filter([oMigratedC, oMigratedG], false);
				var oMigrateFilter = new Filter([orMigrate], true);
				// Begin of change - Release 1
				var aInboxApproverMatrix = component.AppModel.getProperty("/staffInfo/inboxApproverMatrix"),
					bDeptAdmin = false,
					bOhrss = false;
				bDeptAdmin = aInboxApproverMatrix.some(item => item.STAFF_USER_GRP === component.getI18n("CwsRequest.DepAdmin"));
				bOhrss = aInboxApproverMatrix.some(item => item.STAFF_USER_GRP === component.getI18n("CwsRequest.OHRSS"))
					// if (oRole === component.getI18n("CwsRequest.DepAdmin")) {
				if (bDeptAdmin && !bOhrss) {
					// End of change - Release 1
					var oLogData = component.AppModel.getProperty("/staffInfo");
					var submittedByFilter = new Filter("SUBMITTED_BY", FilterOperator.EQ, staffId);
					var staffIdFilter = new Filter("STAFF_ID", FilterOperator.EQ, staffId);
					var FDLUFilter = new Filter("FDLU", FilterOperator.EQ, FDLU);
					var ULUFilter = new Filter("ULU", FilterOperator.EQ, ULU);
					var cFilter = new Filter([FDLUFilter, ULUFilter], true);
					var StaffBy = new Filter([cFilter, submittedByFilter, staffIdFilter], false);
					var aFilters,
						dynamicFilters = [];
					for (var i = 0; i < oLogData.inboxApproverMatrix.length; i++) {
						aFilters = [];
						if (oLogData.inboxApproverMatrix[i].ULU_C !== "ALL" && oLogData.inboxApproverMatrix[i].STAFF_USER_GRP === oRole) {
							aFilters.push(new Filter("ULU", FilterOperator.EQ, oLogData.inboxApproverMatrix[i].ULU_C)); //testing ULU	
						}
						if (oLogData.inboxApproverMatrix[i].FDLU_C !== "ALL" && oLogData.inboxApproverMatrix[i].STAFF_USER_GRP === oRole) {
							aFilters.push(new Filter("FDLU", FilterOperator.EQ, oLogData.inboxApproverMatrix[i].FDLU_C)); //testing FDLU	
						}
						if (aFilters.length > 0)
							dynamicFilters.push(new sap.ui.model.Filter(aFilters, true));
					}
					var oULUFDLU = new Filter(dynamicFilters, false);
					if (dynamicFilters.length > 0) {
						andFilter.push(new sap.ui.model.Filter([oULUFDLU, StaffBy, modifiedBy, oMigrateFilter], false));
					} else {
						andFilter.push(new sap.ui.model.Filter([StaffBy, modifiedBy, oMigrateFilter], false));
					}

				} else {
					if (!bOhrss) {
						var sFilter = new sap.ui.model.Filter([
							new sap.ui.model.Filter("SUBMITTED_BY", FilterOperator.EQ, staffId),
							new sap.ui.model.Filter("STAFF_ID", FilterOperator.EQ, staffId)
						], false);
						andFilter.push(new sap.ui.model.Filter(sFilter, false));
					}
				}
				aFilter.push(new sap.ui.model.Filter(andFilter, true));
				return aFilter;
			},

			_fnWithdrawn: function (component) {
				var staffId = component.AppModel.getProperty("/loggedInUserStfNumber");
				var FDLU = component.AppModel.getProperty("/primaryAssigment/FDLU_C");
				var ULU = component.AppModel.getProperty("/primaryAssigment/ULU_C");
				var oRole = component.AppModel.getProperty("/userRole");
				var andFilter = [];
				var aFilter = [];
				var orFilter = [];
				orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '39')); // withdraw
				andFilter.push(new sap.ui.model.Filter("TYPE", FilterOperator.EQ, 'EXT'));
				andFilter.push(new sap.ui.model.Filter(orFilter, false));
				if (oRole === component.getI18n("CwsRequest.DepAdmin")) {
					var submittedByFilter = new Filter("SUBMITTED_BY", FilterOperator.EQ, staffId);
					var staffIdFilter = new Filter("STAFF_ID", FilterOperator.EQ, staffId);
					var FDLUFilter = new Filter("FDLU", FilterOperator.EQ, FDLU);
					var ULUFilter = new Filter("ULU", FilterOperator.EQ, ULU);
					var cFilter = new Filter([FDLUFilter, ULUFilter], true);
					var StaffBy = new Filter([submittedByFilter, staffIdFilter], false);
					andFilter.push(new sap.ui.model.Filter([cFilter, StaffBy], false));
				} else {
					var sFilter = new sap.ui.model.Filter([
						new sap.ui.model.Filter("SUBMITTED_BY", FilterOperator.EQ, staffId),
						new sap.ui.model.Filter("STAFF_ID", FilterOperator.EQ, staffId)
					], false);
					andFilter.push(new sap.ui.model.Filter(sFilter, false));
				}
				aFilter.push(new sap.ui.model.Filter(andFilter, true));
				return aFilter;
			},

			_fnClosed: function (component) {
				var staffId = component.AppModel.getProperty("/loggedInUserStfNumber");
				var FDLU = component.AppModel.getProperty("/primaryAssigment/FDLU_C");
				var ULU = component.AppModel.getProperty("/primaryAssigment/ULU_C");
				var oRole = component.AppModel.getProperty("/userRole");
				var andFilter = [];
				var aFilter = [];
				var orFilter = [];
				orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '48')); // closed
				andFilter.push(new sap.ui.model.Filter("TYPE", FilterOperator.EQ, 'EXT'));
				andFilter.push(new sap.ui.model.Filter(orFilter, false));
				if (oRole === component.getI18n("CwsRequest.DepAdmin")) {
					var submittedByFilter = new Filter("SUBMITTED_BY", FilterOperator.EQ, staffId);
					var staffIdFilter = new Filter("STAFF_ID", FilterOperator.EQ, staffId);
					var modifiedByFilter = new Filter("MODIFIED_BY", FilterOperator.EQ, staffId);
					var FDLUFilter = new Filter("FDLU", FilterOperator.EQ, FDLU);
					var ULUFilter = new Filter("ULU", FilterOperator.EQ, ULU);
					var cFilter = new Filter([FDLUFilter, ULUFilter], true);
					var StaffBy = new Filter([submittedByFilter, staffIdFilter, modifiedByFilter], false);
					andFilter.push(new sap.ui.model.Filter([cFilter, StaffBy], false));
				} else {
					var sFilter = new sap.ui.model.Filter([
						new sap.ui.model.Filter("SUBMITTED_BY", FilterOperator.EQ, staffId),
						new sap.ui.model.Filter("STAFF_ID", FilterOperator.EQ, staffId)
					], false);
					andFilter.push(new sap.ui.model.Filter(sFilter, false));
				}
				aFilter.push(new sap.ui.model.Filter(andFilter, true));
				return aFilter;
			},

			_fnDelete: function (component) {
				var staffId = component.AppModel.getProperty("/loggedInUserStfNumber");
				var FDLU = component.AppModel.getProperty("/primaryAssigment/FDLU_C");
				var ULU = component.AppModel.getProperty("/primaryAssigment/ULU_C");
				var oRole = component.AppModel.getProperty("/userRole");
				var andFilter = [];
				var aFilter = [];
				var orFilter = [];
				orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '49')); // Mark for Deletion
				andFilter.push(new sap.ui.model.Filter("TYPE", FilterOperator.EQ, 'EXT'));
				andFilter.push(new sap.ui.model.Filter(orFilter, false));
				if (oRole === component.getI18n("CwsRequest.DepAdmin")) {
					var submittedByFilter = new Filter("SUBMITTED_BY", FilterOperator.EQ, staffId);
					var staffIdFilter = new Filter("STAFF_ID", FilterOperator.EQ, staffId);
					var FDLUFilter = new Filter("FDLU", FilterOperator.EQ, FDLU);
					var ULUFilter = new Filter("ULU", FilterOperator.EQ, ULU);
					var cFilter = new Filter([FDLUFilter, ULUFilter], true);
					var StaffBy = new Filter([submittedByFilter, staffIdFilter], false);
					andFilter.push(new sap.ui.model.Filter([cFilter, StaffBy], false));
				} else {
					var sFilter = new sap.ui.model.Filter([
						new sap.ui.model.Filter("SUBMITTED_BY", FilterOperator.EQ, staffId),
						new sap.ui.model.Filter("STAFF_ID", FilterOperator.EQ, staffId)
					], false);
					andFilter.push(new sap.ui.model.Filter(sFilter, false));
				}
				aFilter.push(new sap.ui.model.Filter(andFilter, true));
				return aFilter;
			},

			_fnEssProcess: function (component) {
				var staffId = component.AppModel.getProperty("/loggedInUserStfNumber");
				var FDLU = component.AppModel.getProperty("/primaryAssigment/FDLU_C");
				var ULU = component.AppModel.getProperty("/primaryAssigment/ULU_C");
				var oRole = component.AppModel.getProperty("/userRole");
				var andFilter = [];
				var aFilter = [];
				var orFilter = [];
				//02,03,04,05,06,08
				orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '32'));
				orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '33'));
				orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '34'));
				andFilter.push(new sap.ui.model.Filter("TYPE", FilterOperator.EQ, 'EXT'));
				andFilter.push(new sap.ui.model.Filter(orFilter, false));
				if (oRole === component.getI18n("CwsRequest.DepAdmin")) {
					var submittedByFilter = new Filter("SUBMITTED_BY", FilterOperator.EQ, staffId);
					var staffIdFilter = new Filter("STAFF_ID", FilterOperator.EQ, staffId);
					var FDLUFilter = new Filter("FDLU", FilterOperator.EQ, FDLU);
					var ULUFilter = new Filter("ULU", FilterOperator.EQ, ULU);
					var cFilter = new Filter([FDLUFilter, ULUFilter], true);
					var StaffBy = new Filter([submittedByFilter, staffIdFilter], false);
					andFilter.push(new sap.ui.model.Filter([cFilter, StaffBy], false));
				} else {
					var sFilter = new sap.ui.model.Filter([
						new sap.ui.model.Filter("SUBMITTED_BY", FilterOperator.EQ, staffId),
						new sap.ui.model.Filter("STAFF_ID", FilterOperator.EQ, staffId)
					], false);
					andFilter.push(new sap.ui.model.Filter(sFilter, false));
				}
				aFilter.push(new sap.ui.model.Filter(andFilter, true));
				return aFilter;
			},
			_fnDeptAdminDraft: function (component) {
				var appMatrixAuth = component.AppModel.getProperty("/appMatrixAuth");
				var aFilter = [];
				var orFilter = [];
				orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '31'));
				orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '44'));
				orFilter.push(new sap.ui.model.Filter("REQUEST_STATUS", FilterOperator.EQ, '45'));
				var oUserBasedFilter = new sap.ui.model.Filter(orFilter, false);
				var oUluFdluMultipleList = this._fnFilterForDeptAdminOnUluFdlu(component, appMatrixAuth);
				aFilter.push(new sap.ui.model.Filter({
					filters: [oUserBasedFilter, oUluFdluMultipleList],
					and: true
				}));
				return aFilter;
			},
			_fnEssAllStatus: function (component) {
				var staffId = component.AppModel.getProperty("/loggedInUserStfNumber");
				var FDLU = component.AppModel.getProperty("/primaryAssigment/FDLU_C");
				var ULU = component.AppModel.getProperty("/primaryAssigment/ULU_C");
				var oRole = component.AppModel.getProperty("/userRole");
				var andFilter = [];
				var aFilter = [];
				if (oRole === component.getI18n("CwsRequest.DepAdmin")) {
					var submittedByFilter = new Filter("SUBMITTED_BY", FilterOperator.EQ, staffId);
					var staffIdFilter = new Filter("STAFF_ID", FilterOperator.EQ, staffId);
					var FDLUFilter = new Filter("FDLU", FilterOperator.EQ, FDLU);
					var ULUFilter = new Filter("ULU", FilterOperator.EQ, ULU);
					var cFilter = new Filter([FDLUFilter, ULUFilter], true);
					var StaffBy = new Filter([submittedByFilter, staffIdFilter], false);
					andFilter.push(new sap.ui.model.Filter([cFilter, StaffBy], false));
				} else {
					var sFilter = new sap.ui.model.Filter([
						new sap.ui.model.Filter("SUBMITTED_BY", FilterOperator.EQ, staffId),
						new sap.ui.model.Filter("STAFF_ID", FilterOperator.EQ, staffId)
					], false);
					andFilter.push(new sap.ui.model.Filter(sFilter, false));
				}
				andFilter.push(new sap.ui.model.Filter("TYPE", FilterOperator.EQ, 'EXT'));
				aFilter.push(new sap.ui.model.Filter(andFilter, true));
				return aFilter;
			},
			_fnFilterForDeptAdminOnUluFdlu: function (component, claimAuthorizations) {
				var aUluFdluFilter = [];
				var aFinalUluFdluFilter = [];
				jQuery.sap.each(claimAuthorizations, function (i, authElement) {
					aUluFdluFilter = [];
					if (authElement.STAFF_USER_GRP === component.getI18n("CwsRequest.User.DeptAdminAlias")) {
						aUluFdluFilter.push(new sap.ui.model.Filter("ULU", FilterOperator.EQ, authElement.ULU_C)); //testing ULU
						aUluFdluFilter.push(new sap.ui.model.Filter("FDLU", FilterOperator.EQ, authElement.FDLU_C)); //testing FDLU
						aFinalUluFdluFilter.push(new sap.ui.model.Filter(aUluFdluFilter, true));
					}
				});

				var oUluFdluMultipleList = new Filter({
					filters: aFinalUluFdluFilter,
					and: false
				});
				return oUluFdluMultipleList;
			},
			_generateFilter: function (sValueToFilter, aFilterValues, sOperator) {
				sOperator = sOperator || sap.ui.model.FilterOperator.EQ;
				var aFilterArray = aFilterValues.map(function (sFilterValue) {
					return new sap.ui.model.Filter(sValueToFilter, sOperator, sFilterValue);
				});
				return aFilterArray;
			},
			_bindItems: function (component, controlId, sPath, oSorter, oTemplate, aFilter) {
				var oControl = component.getUIControl(controlId);
				oControl.bindItems({
					path: sPath,
					sorter: oSorter,
					template: oTemplate,
					filters: aFilter //filters //oFilter//filters
				});
			},

			_fnDeptAdminEdit: function (ulu, fdlu, component) {
				var oLogData = component.AppModel.getProperty("/staffInfo"),
					oRole = component.AppModel.getProperty("/userRole"),
					oFilterDept = [];
				var found = false;
				for (var i = 0; i < oLogData.inboxApproverMatrix.length; i++) {
					if (oLogData.inboxApproverMatrix[i].STAFF_USER_GRP === oRole && oLogData.inboxApproverMatrix[i].ULU_C && oLogData.inboxApproverMatrix[
							i].FDLU_C) {
						if (oLogData.inboxApproverMatrix[i].ULU_C === "ALL" && oLogData.inboxApproverMatrix[i].FDLU_C === "ALL") {
							found = true;
						} else if (oLogData.inboxApproverMatrix[i].ULU_C !== "ALL" && oLogData.inboxApproverMatrix[i].FDLU_C === "ALL") {
							found = Boolean(ulu === oLogData.inboxApproverMatrix[i].ULU_C);
						} else if (oLogData.inboxApproverMatrix[i].ULU_C !== "ALL" && oLogData.inboxApproverMatrix[i].FDLU_C !== "ALL") {
							found = Boolean(ulu === oLogData.inboxApproverMatrix[i].ULU_C &&
								fdlu === oLogData.inboxApproverMatrix[i].FDLU_C);
						}
					}

					if (found)
						break;
				}
				component.AppModel.setProperty("/sEdit", found);
				// if (oFilterDept.length > 0) {
				// 	var found = oFilterDept.some(function (item) {
				// 		return item.ULU_C === ulu && item.FDLU_C === fdlu;
				// 	});
				// 	component.AppModel.setProperty("/sEdit", found);
				// }

			},

			_handleOpenFragment: function (component, fragmentName, fragId, sDialogTab) {
				component._oDialog = null;
				component._oDialog = undefined;
				if (!component._oDialog) {
					component._oDialog = sap.ui.xmlfragment(fragId,
						fragmentName, component);
					component.getView().addDependent(component._oDialog);
				}
				if (sDialogTab) {
					component._oDialog.open(sDialogTab);
				} else {
					component._oDialog.open();
				}

			},
			_handleCloseOpenedFragment: function (component) {
				if (component._oDialog) {
					component._oDialog.destroy();
					component._oDialog = null;
					component._oDialog = undefined;
				}
			},

			_handleOpenPopOver: function (oEvent, component, _pQuickView, fragmentName, fragId) {
				var oButton = oEvent.getSource(),
					oView = component.getView();

				if (!component._pQuickView) {
					component._pQuickView = Fragment.load({
						id: fragId,
						name: fragmentName,
						controller: component
					}).then(function (oQuickView) {
						oView.addDependent(oQuickView);
						return oQuickView;
					});
				}
				component._pQuickView.then(function (oQuickView) {
					oQuickView.openBy(oButton);
				});
			},

			capitalizeWords: function (str) {
				str = str.toLowerCase();
				return str.replace(/\b\w/g, (match) => match.toUpperCase());
			},

			isValidDate: function (input) {
				var date = new Date(input);
				return date instanceof Date && !isNaN(date);
			},

			_onPressSearchCWRequest: function (sValue, component) {
				var filterSDate;
				var filterNusNetId = new sap.ui.model.Filter([
					new sap.ui.model.Filter("STAFF_NUSNET_ID", sap.ui.model.FilterOperator.Contains, sValue.toUpperCase()),
					new sap.ui.model.Filter("STAFF_NUSNET_ID", sap.ui.model.FilterOperator.Contains, sValue.toLowerCase()),
					new sap.ui.model.Filter("STAFF_NUSNET_ID", sap.ui.model.FilterOperator.Contains, this.capitalizeWords(sValue))
				], false);

				var filterProcess = new sap.ui.model.Filter([
					new sap.ui.model.Filter("PROCESS_TITLE", sap.ui.model.FilterOperator.Contains, sValue.toUpperCase()),
					new sap.ui.model.Filter("PROCESS_TITLE", sap.ui.model.FilterOperator.Contains, sValue.toLowerCase()),
					new sap.ui.model.Filter("PROCESS_TITLE", sap.ui.model.FilterOperator.Contains, this.capitalizeWords(sValue))
				], false);

				var filterSubtype = new sap.ui.model.Filter([
					new sap.ui.model.Filter("SUB_TYPE_T", sap.ui.model.FilterOperator.Contains, sValue.toUpperCase()),
					new sap.ui.model.Filter("SUB_TYPE_T", sap.ui.model.FilterOperator.Contains, sValue.toLowerCase()),
					new sap.ui.model.Filter("SUB_TYPE_T", sap.ui.model.FilterOperator.Contains, this.capitalizeWords(sValue))
				], false);

				var filterFullName = new sap.ui.model.Filter([
					new sap.ui.model.Filter("FULL_NM", sap.ui.model.FilterOperator.Contains, sValue.toUpperCase()),
					new sap.ui.model.Filter("FULL_NM", sap.ui.model.FilterOperator.Contains, sValue.toLowerCase()),
					new sap.ui.model.Filter("FULL_NM", sap.ui.model.FilterOperator.Contains, this.capitalizeWords(sValue))
				], false);

				if (this.isValidDate(sValue)) {
					var dateValue;
					if (typeof sValue === 'string') {
						dateValue = new Date(sValue);
					} else if (sValue instanceof Date) {
						dateValue = sValue;
					} else {
						// Handle invalid input
					}

					filterSDate = new sap.ui.model.Filter("START_DATE", sap.ui.model.FilterOperator.EQ, dateValue);
				}
				var filterSfStfNumber = new sap.ui.model.Filter("SF_STF_NUMBER", sap.ui.model.FilterOperator.Contains, sValue);
				var filterStfNumber = new sap.ui.model.Filter("STAFF_ID", sap.ui.model.FilterOperator.Contains, sValue);
				// var filterReqType = new sap.ui.model.Filter("REQUEST_TYPE", sap.ui.model.FilterOperator.Contains, sValue);
				var filterSubmittedByNid = new sap.ui.model.Filter([
					new sap.ui.model.Filter("SUBMITTED_BY_FULLNAME", sap.ui.model.FilterOperator.Contains, sValue.toUpperCase()),
					new sap.ui.model.Filter("SUBMITTED_BY_FULLNAME", sap.ui.model.FilterOperator.Contains, sValue.toLowerCase()),
					new sap.ui.model.Filter("SUBMITTED_BY_FULLNAME", sap.ui.model.FilterOperator.Contains, this.capitalizeWords(sValue))
				], false);
				// Begin of change - CCEV3364
				// var filterRequestId = new sap.ui.model.Filter("REQUEST_ID", sap.ui.model.FilterOperator.Contains, sValue);
				var filterRequestId = new sap.ui.model.Filter("REQUEST_ID", sap.ui.model.FilterOperator.Contains, sValue.trim());
				// End of change - CCEV3364
				var filterStatusAlias = new sap.ui.model.Filter([
					new sap.ui.model.Filter("STATUS_ALIAS", sap.ui.model.FilterOperator.Contains, sValue.toUpperCase()),
					new sap.ui.model.Filter("STATUS_ALIAS", sap.ui.model.FilterOperator.Contains, sValue.toLowerCase()),
					new sap.ui.model.Filter("STATUS_ALIAS", sap.ui.model.FilterOperator.Contains, this.capitalizeWords(sValue))
				], false);

				var filterClient = new sap.ui.model.Filter([
					new sap.ui.model.Filter("CLIENT_NAME", sap.ui.model.FilterOperator.Contains, sValue.toUpperCase()),
					new sap.ui.model.Filter("CLIENT_NAME", sap.ui.model.FilterOperator.Contains, sValue.toLowerCase()),
					new sap.ui.model.Filter("CLIENT_NAME", sap.ui.model.FilterOperator.Contains, this.capitalizeWords(sValue))
				], false);

				// if (filterSDate) {
				// 	var filtersGrp = new Filter({
				// 		filters: [filterSDate],
				// 		and: false
				// 	});
				// } else {
				var filtersGrp = new Filter({
					filters: [filterNusNetId, filterProcess, filterSubtype, filterFullName,
						filterSfStfNumber, filterStfNumber, filterSubmittedByNid, filterRequestId,
						filterStatusAlias, filterClient
					],
					and: false
				});
				// }
				var globalFiltersGrp = new Filter({
					filters: component.GlobalFilterForTable,
					and: false
				});

				var finalFilterGrp = new Filter({
					filters: [globalFiltersGrp, filtersGrp],
					and: true
				});
				return [finalFilterGrp];
			},
			_filterSortingRequestTable: function (component, oTable, sValue, oSelectedSort, sortingMethod, oSelectedGroup, groupMethod) {
				var filterNusNetId = new sap.ui.model.Filter("STAFF_NUSNET_ID", sap.ui.model.FilterOperator.Contains, sValue);
				var filterFullName = new sap.ui.model.Filter("FULL_NM", sap.ui.model.FilterOperator.Contains, sValue);
				var filterSfStfNumber = new sap.ui.model.Filter("SF_STF_NUMBER", sap.ui.model.FilterOperator.Contains, sValue);
				var filterStfNumber = new sap.ui.model.Filter("STAFF_ID", sap.ui.model.FilterOperator.Contains, sValue);
				var filterRequestType = new sap.ui.model.Filter("REQUEST_TYPE", sap.ui.model.FilterOperator.Contains, sValue);
				var filterSubmittedByNid = new sap.ui.model.Filter("SUBMITTED_BY", sap.ui.model.FilterOperator.Contains, sValue);
				var filterRequestId = new sap.ui.model.Filter("REQUEST_ID", sap.ui.model.FilterOperator.Contains, sValue);
				var filterStatusAlias = new sap.ui.model.Filter("STATUS_ALIAS", sap.ui.model.FilterOperator.Contains, sValue);
				var filterClient = new sap.ui.model.Filter("CLIENT_NAME", sap.ui.model.FilterOperator.Contains, sValue);

				var filtersGrp = new Filter({
					filters: [filterNusNetId, filterFullName,
						filterSfStfNumber, filterStfNumber, filterRequestType, filterSubmittedByNid, filterRequestId,
						filterStatusAlias, filterClient
					],
					and: false
				});
				var globalFiltersGrp = new Filter({
					filters: component.GlobalFilterForTable,
					and: false
				});

				var finalFilterGrp = new Filter({
					filters: [globalFiltersGrp, filtersGrp],
					and: true
				});
				var oBinding = oTable.getBinding("items");
				//handling filter mechanism
				oBinding.filter([finalFilterGrp], FilterType.Application); //apply the filter

				var aSorter = [];
				//handle grouping mechanism
				if (oSelectedGroup) {
					var groupColumn = oSelectedGroup.getProperty("key");
					aSorter.push(new Sorter({
						path: groupColumn,
						group: true,
						descending: groupMethod
					}));
				}

				//handling sorting mechanism
				var sortingColumn = oSelectedSort.getProperty("key");
				switch (sortingColumn) {
				case "Period":
					aSorter.push(new Sorter({
						path: "CLAIM_YEAR",
						descending: sortingMethod
					}));
					aSorter.push(new Sorter({
						path: "CLAIM_MONTH",
						descending: sortingMethod
					}));
					break;
				default:
					aSorter.push(new Sorter({
						path: sortingColumn,
						descending: sortingMethod
					}));
					break;
				}
				oBinding.sort(aSorter);
			},
			_fnOpenQuickViewForDepartmentAdmin: function (component, serviceUrl) {
				component.AppModel.setProperty("/employeeInformation/pageId", component.AppModel.getProperty("/loggedInUserStfNumber"));
				component.AppModel.setProperty("/employeeInformation/FULL_NM", component.AppModel.getProperty("/staffInfo/FULL_NM"));
				component.AppModel.setProperty("/employeeInformation/WORK_TITLE", "Claim Assistant (E-Claims)");
				var oHeaders = this._headerToken(component);
				Services._loadDataUsingJsonModel(serviceUrl, null, "GET", oHeaders, function (oData) {
					component.AppModel.setProperty("/employeeInformation/groups", [oData.getSource().getData()]);
				}.bind(component));
			},
			_fnOpenQuickViewForStaff: function (component, serviceUrl, oDataModel) {
				var aFilter = [];
				aFilter.push(new Filter("NUSNET_ID", FilterOperator.EQ, component.AppModel.getProperty("/loggedInUserId").toString()));
				aFilter.push(new Filter("STF_NUMBER", FilterOperator.EQ, component.AppModel.getProperty("/loggedInUserStfNumber")));
				aFilter.push(new Filter("SF_STF_NUMBER", FilterOperator.EQ, component.AppModel.getProperty("/loggedInUserSfStfNumber")));
				var filters = new Filter({
					filters: aFilter,
					and: true
				});
				Services._readDataUsingOdataModel(serviceUrl, oDataModel, component, [filters], function (oData) {
					if (oData.results.length) {
						var isEntered = false;
						var sUluFdlu = "";
						for (var t = 0; t < oData.results.length; t++) {
							var objAssign = oData.results[t];
							if (new Date() >= new Date(objAssign.START_DATE) && new Date() <= new Date(objAssign.END_DATE)) {
								component.AppModel.setProperty("/employeeInformation/pageId", objAssign.STF_NUMBER);
								component.AppModel.setProperty("/employeeInformation/FULL_NM", objAssign.FULL_NM);
								component.AppModel.setProperty("/employeeInformation/WORK_TITLE", objAssign.WORK_TITLE);
								component.AppModel.setProperty("/employeeInformation/groups/0/elements/0/value", objAssign.COMPANY_T);
								component.AppModel.setProperty("/employeeInformation/groups/0/elements/2/value", objAssign.JOB_GRD_T + "(" + objAssign.JOB_GRD_C +
									")");
								component.AppModel.setProperty("/employeeInformation/groups/0/elements/3/value", objAssign.EMAIL);
								component.AppModel.setProperty("/employeeInformation/groups/0/elements/4/value", objAssign.EMP_CAT_T);

								if (isEntered) {
									sUluFdlu = sUluFdlu.concat("\n\n", objAssign.ULU_T).concat("(", objAssign.ULU_C).concat(") / ",
										objAssign.FDLU_T).concat("(", objAssign.FDLU_C).concat(")", "")
								} else {
									sUluFdlu = sUluFdlu.concat("", objAssign.ULU_T).concat("(", objAssign.ULU_C).concat(") \n ",
										objAssign.FDLU_T).concat("(", objAssign.FDLU_C).concat(")", "")
								}
								isEntered = true;
								component.AppModel.setProperty("/employeeInformation/groups/0/elements/1/value", sUluFdlu);
							}
						}

						//	that.AppModel.setProperty("/employeeInformation/groups/0/elements/6/value", oData.results[0].EMP_GP_T);
					}
				}.bind(component));

			},
			_fnHandleStaffId: function (component) {
				var userRole = component.AppModel.getProperty("/userRole");
				if (userRole === component.getI18n("CwsRequest.User.StaffAlias")) {
					return component.AppModel.getProperty("/loggedInUserId");
				}
				if (userRole === component.getI18n("CwsRequest.User.DeptAdminAlias")) {
					// return component.AppModel.getProperty("/claimRequest/createClaimRequest/staffList/0/NUSNET_ID");
					return component.AppModel.getProperty("/loggedInUserId");
				} else {
					return component.AppModel.getProperty("/loggedInUserId");
				}

			},
			handlingSession: function (component) {
				this.setIdleTimeout(15000, function () {}, function () {});
			},
			_fnSortingEclaimItemData: function (claimItems) {
				claimItems.sort(
					(objA, objB) => Number(new Date(objA.CLAIM_START_DATE)) - Number(new Date(objB.CLAIM_START_DATE)),
				);
				return claimItems;
			},

			setIdleTimeout: function (millis, onIdle, onUnidle) {
				var timeout = 0;
				startTimer();

				function startTimer() {
					timeout = setTimeout(onExpires, millis);
					document.addEventListener("mousemove", onActivity);
					document.addEventListener("keydown", onActivity);
					document.addEventListener("touchstart", onActivity);
				}

				function onExpires() {
					timeout = 0;
					onIdle();
				}

				function onActivity() {
					if (timeout) clearTimeout(timeout);
					else onUnidle();
					//since the mouse is moving, we turn off our event hooks for 1 second
					document.removeEventListener("mousemove", onActivity);
					document.removeEventListener("keydown", onActivity);
					document.removeEventListener("touchstart", onActivity);
					setTimeout(startTimer, 1000);
				}
			},
			_clearModelBeforeNavigationToCWDetailView: function (component) {
				component.AppModel.setProperty("/cwsRequest/createCWSRequest", AppConstant.cwsRequest.createCWSRequest); //to clear before navigating to the next screens
			},
			_fnSubmitClaim: function (component, callBackFx) {
				var serviceUrl = Config.dbOperations.postClaim;
				var oHeaders = this._headerToken(component);
				Services._loadDataUsingJsonModel(serviceUrl, component.aSaveObj, "POST", oHeaders, function (oData) {
					callBackFx(oData);
				}.bind(this));
			},
			_fnValidateClaim: function (component, callBackFx) {
				var serviceUrl = Config.dbOperations.validateClaim;
				var oHeaders = this._headerToken(component);
				Services._loadDataUsingJsonModel(serviceUrl, component.aSaveObj, "POST", oHeaders, function (oData) {
					callBackFx(oData);
				}.bind(this));
			},
			_fnCrossAppNavigationToInbox: function () {
				var oCrossAppNavigator = sap.ushell.Container.getService("CrossApplicationNavigation"); // get a handle on the global XAppNav service
				var hash = (oCrossAppNavigator && oCrossAppNavigator.hrefForExternal({
					target: {
						semanticObject: "inbox",
						action: "Display"
					},
					params: {}
				})) || ""; // generate the Hash to display a Supplier
				// hash = hash + "&/taskdetail/" + project + "/" + objData.TASK_INST_ID + "/" + layout;
				oCrossAppNavigator.toExternal({
					target: {
						shellHash: hash
					}
				}); // navigate to Supplier application
			},

			_fnCrossAppNavigationToReport: function () {
				var oCrossAppNavigator = sap.ushell.Container.getService("CrossApplicationNavigation"); // get a handle on the global XAppNav service
				var hash = (oCrossAppNavigator && oCrossAppNavigator.hrefForExternal({
					target: {
						semanticObject: "cwnedreport",
						action: "Display"
					},
					params: {}
				})) || "";
				oCrossAppNavigator.toExternal({
					target: {
						shellHash: hash
					}
				});
			},

			_fnCrossAppNavigationToofn: function () {
				var oCrossAppNavigator = sap.ushell.Container.getService("CrossApplicationNavigation"); // get a handle on the global XAppNav service
				var hash = (oCrossAppNavigator && oCrossAppNavigator.hrefForExternal({
					target: {
						semanticObject: "ofnreportview",
						action: "Display"
					},
					params: {}
				})) || "";
				oCrossAppNavigator.toExternal({
					target: {
						shellHash: hash
					}
				});
			},

			_manageSavePaymentsNCloseButtonVisibility: function (component, role) {

				var requestData = component.AppModel.getProperty("/cwsRequest/createCWSRequest");
				var isCloseButton = false,
					savePayments = false;

				//Check for Migrated Requests / Internal CWS or Internal NED / Not allowed for Edit 2021 and past records
				if (requestData.MIGRATED && ((requestData.PROCESS_NAME === component.getI18n("CwsRequest.IntCWSProcess")) || (requestData.PROCESS_NAME ===
						component.getI18n("CwsRequest.IntNEDProcess")) || (requestData.END_DATE <= new Date(component.getI18n(
						"CwsRequest.MigrationDate.Allowed"))))) {
					isCloseButton = false;
					savePayments = false;
				} else if (requestData.REQUEST_STATUS === component.getI18n("CwsRequest.Status.Approved")) { //In rest other approved cases 
					savePayments = true;
					if (new Date() > requestData.END_DATE) { //Close Button to be only show if End Date is already passed
						//Check by Department Admin
						if (role === component.getI18n("CwsRequest.DepAdmin") && (component.AppModel.getProperty("/sEdit"))) {
							isCloseButton = true;
						} else if (requestData.SUBMITTED_BY === component.AppModel.getProperty("/loggedInUserStfNumber") || requestData.STAFF_ID ===
							component.AppModel.getProperty("/loggedInUserStfNumber")) { //Check by Logged In user as a Staff
							isCloseButton = true;
						}

					}

					if (savePayments) {
						//Default add one received payment in case of approved 
						component.onPressAddReceivedPayment(null, true);
						requestData.receivedPaymentList = component.AppModel.getProperty("/cwsRequest/createCWSRequest/receivedPaymentList");
					}

					if (savePayments && isCloseButton) { // Further check with respect to Amount
						this._handleVisibilityOnlyWithAmount(requestData, component);
						isCloseButton = requestData.isCloseButton;
						savePayments = requestData.savePayments;
					}
				}

				var showEditButtonApproved = component.AppModel.getProperty("/showEditButtonApproved"); //If the Edit button is Pressed
				isCloseButton = (showEditButtonApproved && isCloseButton);
				savePayments = (showEditButtonApproved && savePayments);

				component.AppModel.setProperty("/showCloseButton", isCloseButton);
				component.AppModel.setProperty("/showSavePayments", savePayments);
				component.AppModel.setProperty("/cwsRequest/createCWSRequest/", requestData);
			},

			_handleVisibilityOnlyWithAmount: function (requestData, component, isModel) {
				var agreedAmount = 0,
					receivedAmount = 0;
				var isCloseButton = false,
					savePayments = false,
					bAllClearDocNo = true,
					bIsWaived = false;

				//Agreed Payment List
				jQuery.sap.each(requestData.paymentList, function (i, pElement) {
					if (pElement.REMUNERATION_TYPE === component.getI18n("CwsRequest.Rmn.Monetary")) {
						agreedAmount += (pElement.AMOUNT) ? parseFloat(pElement.AMOUNT) : 0;
					}
				});

				//Received Payment List
				jQuery.sap.each(requestData.receivedPaymentList, function (i, pElement) {
					if (pElement.REMUNERATION_TYPE === component.getI18n("CwsRequest.Rmn.Monetary") && pElement.PAYMENT_REQ_STATUS !== "64") {
						receivedAmount += (pElement.AMOUNT) ? parseFloat(pElement.AMOUNT) : 0;
						if (!pElement.CLR_DOC_NO) {
							bAllClearDocNo = false;
						}
					}
				});

				//Received Payment List
				jQuery.sap.each(requestData.paymentList, function (i, pElement) {
					if (pElement.IS_WAIVED === "Y") {
						bIsWaived = true;
					}
				});

				if (receivedAmount === 0 || (agreedAmount > 0 && receivedAmount > 0 && (agreedAmount > receivedAmount) /* && (new Date() > requestData.END_DATE)*/ )) {
					savePayments = true;
					isCloseButton = false;
				} else if ((agreedAmount === 0 && receivedAmount === 0) || (agreedAmount > 0 && receivedAmount > 0 && agreedAmount ===
						receivedAmount || (receivedAmount > agreedAmount))) {
					if (!bIsWaived && !bAllClearDocNo) {
						savePayments = true;
						isCloseButton = false;
					} else {
						savePayments = false;
						isCloseButton = true;
					}
				}

				if (isModel) { //Called upon Live change from UI
					var showEditButtonApproved = component.AppModel.getProperty("/showEditButtonApproved"); //If the Edit button is Pressed
					isCloseButton = (showEditButtonApproved && isCloseButton);
					savePayments = (showEditButtonApproved && savePayments);
					component.AppModel.setProperty("/showCloseButton", isCloseButton);
					component.AppModel.setProperty("/showSavePayments", savePayments);
				}
				requestData.isCloseButton = isCloseButton;
				requestData.savePayments = savePayments;
			},

			_fnInfoDialog: function (component, sText, callBackFx) {
				if (!component.oInfoDialog) {
					component.oInfoDialog = new Dialog({
						type: "Message",
						title: "Information",
						state: "Information",
						titleAlignment: "Center",
						content: new sap.m.FormattedText({
							htmlText: sText
						}),
						beginButton: new sap.m.Button({
							type: "Emphasized",
							text: "Ok",
							press: function () {
								component.oInfoDialog.close();
								component.oInfoDialog.destroy();
								component.oInfoDialog = null;
								component.oInfoDialog = undefined;
								return callBackFx();
							}.bind(this)
						})
					});
				}
				component.oInfoDialog.setEscapeHandler(function () {
					return;
				});
				component.oInfoDialog.open();
			},

			_fnSuccessDialog: function (component, sText, callBackFx) {
				if (!component.oSucessDialog) {
					component.oSucessDialog = new Dialog({
						type: "Message",
						title: "Success",
						state: "Success",
						titleAlignment: "Center",
						content: new Text({
							text: sText
						}),
						beginButton: new sap.m.Button({
							type: "Emphasized",
							text: "Ok",
							press: function () {
								component.oSucessDialog.close();
								component.oSucessDialog.destroy();
								component.oSucessDialog = null;
								component.oSucessDialog = undefined;
								return callBackFx();
							}.bind(this)
						})
					});
				}
				component.oSucessDialog.setEscapeHandler(function () {
					return;
				});
				component.oSucessDialog.open();
			},

			_fnErrorDialog: function (component, sText, callBackFx) {
				if (!component.oErrorDialog) {
					component.oErrorDialog = new Dialog({
						type: "Message",
						title: "Error",
						state: "Error",
						titleAlignment: "Center",
						content: new Text({
							text: sText
						}),
						beginButton: new sap.m.Button({
							type: "Emphasized",
							text: "Ok",
							press: function () {
								component.oErrorDialog.close();
								component.oErrorDialog.destroy();
								component.oErrorDialog = null;
								component.oErrorDialog = undefined;
								return callBackFx();
							}.bind(this)
						})
					});
				}
				component.oErrorDialog.setEscapeHandler(function () {
					return;
				});
				component.oErrorDialog.open();
			},

			_rebindAllUISections: function (component, postResponse) {

				//Manage Button Visibility
				if (postResponse.REQUEST_STATUS === '31') {
					component.AppModel.setProperty("/cwsRequest/createCWSRequest/statusDisplay", 'Draft');
					if (component.viaRequestorForm) {
						component.lastSuccessRun = new Date();
						component.runAutoSave = true;
						component._handleAutoSave();
					}
				}

				var uiData = component.AppModel.getProperty("/cwsRequest/createCWSRequest");
				uiData.REQ_UNIQUE_ID = postResponse.REQ_UNIQUE_ID;
				uiData.REQUEST_ID = postResponse.REQUEST_ID;

				var postResponseElement;

				//Year Split List
				jQuery.sap.each(uiData.durationSplitList, function (d, splitElement) {
					postResponseElement = postResponse.durationSplitList[d];
					if (postResponseElement && postResponseElement.SPLIT_ID && Number(splitElement.YEAR) === Number(postResponseElement.YEAR)) {
						splitElement.SPLIT_ID = postResponseElement.SPLIT_ID;
					}
				});

				//Assistance List
				jQuery.sap.each(uiData.assistanceList, function (d, assistElement) {
					postResponseElement = postResponse.assistanceList[d];
					if (postResponseElement && postResponseElement.ASSISTANCE_ID && assistElement.STAFF_ID === postResponseElement.STAFF_ID) {
						assistElement.ASSISTANCE_ID = postResponseElement.ASSISTANCE_ID;
					}
				});

				//Payment List
				jQuery.sap.each(uiData.paymentList, function (d, paymentElement) {
					postResponseElement = postResponse.paymentList[d];
					if (postResponseElement && postResponseElement.PAYMENT_ID && Number(paymentElement.YEAR) === Number(postResponseElement.YEAR)) {
						paymentElement.PAYMENT_ID = postResponseElement.PAYMENT_ID;
					}
				});

				component.AppModel.setProperty("/cwsRequest/createCWSRequest", uiData);
			},

			_createColumnClaimResponse: function (component, EdmType) {
				var aCols = [{
					label: component.getI18n("CwsRequest.RequestTable.RequestId"),
					property: 'REQUEST_ID',
					type: EdmType.String
				}, {
					label: 'Request Type',
					property: 'PROCESS_TITLE'
				}, {
					label: component.getI18n("CwsRequest.RequestTable.RequestType"),
					property: 'SUB_TYPE_T',
					type: EdmType.String
				}, {
					label: "Requested For",
					type: EdmType.String,
					property: 'FULL_NM'
				}, {
					label: component.getI18n("CwsRequest.RequestTable.StartDate"),
					property: 'START_DATE',
					type: EdmType.Date,
					format: 'dd mmm, yyyy'
				}, {
					label: component.getI18n("CwsRequest.RequestTable.EndDate"),
					property: 'END_DATE',
					type: EdmType.Date,
					format: 'dd mmm, yyyy'
				}, {
					label: component.getI18n("CwsRequest.RequestTable.Duration"),
					type: EdmType.String,
					property: 'DURATION_DAYS'
				}, {
					label: "Client Name",
					type: EdmType.String,
					property: 'CLIENT_NAME'
				}, {
					label: "Location",
					type: EdmType.String,
					property: 'LOCATION'
				}, {
					label: "During or After Office Hours",
					property: 'WORK_HOURS'
				}, {
					label: "Time Off Required",
					property: 'TIME_OFF_REQD'
				}, {
					label: "Details of Work",
					type: EdmType.String,
					property: 'WORK_DETAILS'
				}, {
					label: "Usage of NUS Property and/or Services",
					type: EdmType.String,
					width: "50%",
					property: 'PROPERTY_USAGE'
				}, {
					label: "Details of NUS Property and/or Services Used",
					type: EdmType.String,
					width: "60%",
					property: 'PROPERTY_DETAILS'
				}, {
					label: "Year",
					property: 'YEAR'
				}, {
					label: "Remuneration Type",
					type: EdmType.String,
					property: 'REMUNERATION_TYPE'
				}, {
					label: "Agreed Amount / Value",
					property: 'AMOUNT'
				}, {
					label: "Currency",
					type: EdmType.String,
					property: 'CURRENCY'
				}, {
					label: "Business Expenses Amount",
					property: 'BIZ_EXP_AMT'
				}, {
					label: "Is Waiver",
					property: 'IS_WAIVED'
				}, {
					label: "Levy Amount",
					property: 'LEVY_AMOUNT'
				}, {
					label: "Description",
					type: EdmType.String,
					property: 'DESCRIPTION'
				}, {
					label: "Payment Date",
					type: EdmType.Date,
					format: 'dd mmm, yyyy',
					property: 'PAYMENT_DATE'
				}, {
					label: "Payment Reference No.",
					property: 'PAYMENT_REF_NO'
				}, {
					label: component.getI18n("CwsRequest.RequestTable.Status"),
					property: 'STATUS_ALIAS',
					type: EdmType.String
				}, {
					label: "Submitted On",
					property: 'SUBMITTED_ON_TS',
					type: EdmType.Date,
					format: 'dd mmm, yyyy hh:mm:ss'
				}, {
					label: "Submitted By",
					property: 'SUBMITTED_BY_NID',
					type: EdmType.String
				}];

				return aCols;
			},

			_createColumnSubmissionResponse: function (component, EdmType) {
				var aCols = [{
					label: component.getI18n("CwsRequest.RequestTable.RequestId"),
					property: 'REQUEST_ID',
					type: EdmType.String
				}, {
					label: 'MassUpload Reference ID',
					property: 'MASS_REF_VAL'
				}, {
					label: 'Staff Name',
					property: 'FULL_NM',
					type: EdmType.String
				}, {
					label: component.getI18n("CwsRequest.RequestTable.StartDate"),
					property: 'START_DATE',
					type: EdmType.Date,
					format: 'dd mmm, yyyy'
				}, {
					label: component.getI18n("CwsRequest.RequestTable.EndDate"),
					property: 'END_DATE',
					type: EdmType.Date,
					format: 'dd mmm, yyyy'
				}, {
					label: 'Client Name',
					type: EdmType.String,
					property: 'CLIENT_NAME'
				}, {
					label: "Message",
					type: EdmType.String,
					property: 'message'
				}];
				return aCols;
			},

			_fndurationLoad: function (dbdurationlist, year) {
				dbdurationlist = $.grep(dbdurationlist, function (n, i) {
					return n.IS_DELETED === 'N';
				});
				for (var i = 0; i < dbdurationlist.length; i++) {
					if (year === dbdurationlist[i].YEAR) {
						return dbdurationlist[i];
					}
				}
			},

			checkForLastRun: function (lastSuccessRun) {
				var currentDate = new Date();
				lastSuccessRun = (lastSuccessRun) ? lastSuccessRun : new Date();
				var isOk = false;
				if (lastSuccessRun) {
					var seconds = (currentDate.getTime() - lastSuccessRun.getTime()) / 1000;
					isOk = (seconds >= 30);
				}
				return isOk;
			},
			_fnHandleTaskAgent: function (component, loggedInStaffId, staffId, draftId, requestId, processCode, userRole) {
				var aRequestPayload = [];
				var oRequestPayload = {
					"loggedInStaffId": loggedInStaffId,
					"staffId": [staffId],
					"draftId": draftId,
					"requestId": requestId,
					"processCode": processCode,
					"userRole": userRole,
				};
				aRequestPayload.push(oRequestPayload);
				var oHeaders = this._headerToken(component);
				var serviceUrl = Config.dbOperations.fetchTaskAgent;
				var taskAgentModel = new JSONModel();
				taskAgentModel.loadData(serviceUrl, JSON.stringify(aRequestPayload), false, "POST", null, null, oHeaders);
				var bTaskAgentFlag = (taskAgentModel.getData().length) ? taskAgentModel.getData()[0].matchingStaff : false;
				var bMessage = (taskAgentModel.getData().length) ? taskAgentModel.getData()[0].message : '';
				return {
					bTaskAgentFlag: bTaskAgentFlag,
					bMessage: bMessage
				};
			},
			handleVisibilityForTaskAgent: function (component, flagVal) {
				var buttonProps = component.getI18n("CwsRequest.TaskAgent.Props");
				jQuery.sap.each(buttonProps.split(","), function (i, element) {
					component.AppModel.setProperty("/" + element, flagVal);
				});
			}
		});
		return utility;
	},
	true);