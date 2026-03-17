sap.ui.define([
	"sap/ui/model/json/JSONModel",
	"sap/ui/core/mvc/Controller",
	"sap/ui/core/UIComponent",
	"sap/ui/model/Filter",
	"sap/ui/model/FilterOperator",
	"sap/ui/model/FilterType", "../utils/dataformatter", "../utils/services", "sap/ui/core/Fragment", "../utils/utility",
	"../utils/configuration", "sap/m/MessageBox"
], function (JSONModel, Controller, UIComponent, Filter,
	FilterOperator, FilterType, Formatter, Services, Fragment, Utility, Config, MessageBox) {
	"use strict";

	return Controller.extend("nus.edu.sg.cwsnedapwrequest.controller.BaseController", {

		getComponentModel: function (modelName) {
			var model = (modelName) ? this.getOwnerComponent().getModel(modelName) : this.getOwnerComponent().getModel();
			return model;
		},
		setComponentModel: function (modelName) {
			if (modelName) {
				this.getOwnerComponent().setModel(new JSONModel(), modelName);
			}
			return this.getOwnerComponent().getModel(modelName);
		},
		handleRefresh: function () {
			this.getOwnerComponent().getInitialDataForUser();
			// window.location.reload(true);
		},
		getI18n: function (sTextField) {
			var oResourceBundle = this.getOwnerComponent().getModel("i18n").getResourceBundle();
			var i18nTextValue = oResourceBundle.getText(sTextField);
			return i18nTextValue ? i18nTextValue : sTextField;
		},

		handleLiveChangeTa: function (oEvent) {
			var oTextArea = oEvent.getSource(),
				iValueLength = oTextArea.getValue().length,
				iMaxLength = oTextArea.getMaxLength();
			if (iValueLength > iMaxLength) {
				var oText = oTextArea.getValue().substring(0, iValueLength - (iValueLength - iMaxLength));
				oTextArea.setValue(oText);
			}
		},

		/**
		 * Check Amount Value
		 */
		checkAmountValue: function (oEvent) {
			var checkObj = {};
			var srcValue = oEvent.getSource().getValue();
			checkObj.srcValue = Formatter.removeSpecialCharsFromAmount(srcValue);
			checkObj.isValid = ((checkObj.srcValue && !isNaN(checkObj.srcValue)) || checkObj.srcValue === "") ? true : false;
			checkObj.isValid = Number(checkObj.srcValue) > 0 ? checkObj.isValid : false;
			return checkObj;
		},
		onAmountChange: function (oEvent) {
			var updatedVal = "";
			var checkObj = oEvent.getSource().getValue();
			if (checkObj) {
				updatedVal = checkObj.replace(/\,/g, '');
				updatedVal = Math.round(updatedVal * 100) / 100;
				updatedVal.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
				oEvent.getSource().setValue(updatedVal.toFixed(2));
				this.AppModel.setProperty("/TIME_OFF_REQD", updatedVal.toFixed(2));
			} else {
				this.AppModel.setProperty("/TIME_OFF_REQD", "");
				oEvent.getSource().setValue();
			}
		},
		/**
		 * On Enter Format the Amount Value
		 */
		onEnterFormatAmount: function (oEvent) {
			var bindingPath = oEvent.getSource().getBindingContext("AppModel").getPath();
			var bindingProp = oEvent.getSource().getBindingInfo("value").parts[0].path;
			var updatedVal = 0;
			var checkObj = oEvent.getSource().getValue(),
				oAppModelData = oEvent.getSource().getBindingContext("AppModel").getObject(),
				sCurrency = oAppModelData.CURRENCY,
				aNonDecimalCurrencies = this.AppModel.getProperty("/aNonDecimalCurrencies");
			if (checkObj) {
				updatedVal = checkObj.replace(/\,/g, '');
				updatedVal = Math.round(updatedVal * 100) / 100;
				if (aNonDecimalCurrencies.includes(sCurrency) && updatedVal !== Math.floor(updatedVal)) {
					oEvent.getSource().setValueState("Error");
					oEvent.getSource().setValueStateText("Decimal values (" + checkObj + ") are not allowed for the chosen currency - " + sCurrency +
						".");
					oEvent.getSource().setValue("");
				} else {
					updatedVal.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
					oEvent.getSource().setValueState("None");
					oEvent.getSource().setValueStateText("");
					this.AppModel.setProperty(bindingPath + "/" + bindingProp, updatedVal);
					this.AppModel.refresh(true);
				}
			} else {
				this.AppModel.setProperty(bindingPath + "/" + bindingProp, "");
				this.AppModel.refresh(true);
			}
		},
		changeOfficeHours: function (oEvent) {
			var oKey = oEvent.getSource().getSelectedKey();
			/*var oValue = this.AppModel.getProperty("/cwsRequest/createCWSRequest/TIME_OFF_REQD");
			oValue = oValue ? oValue : "";
			if (oKey === "WT01") {
				this.AppModel.setProperty("/TIME_OFF_REQD", oValue);
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/TIME_OFF_REQD", "");
			} else {
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/TIME_OFF_REQD", this.AppModel.getProperty("/TIME_OFF_REQD"));
			}*/

			if (oKey === "WT01") {
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/TIME_OFF_REQD", "");
			}
		},

		/**
		 * Handle Routing
		 */
		handleRouting: function (target, navObj) {
			this.oRouter = this.getOwnerComponent().getRouter();
			if (!navObj) {
				navObj = {};
			}
			if (!navObj.layout) {
				navObj.layout = this.getOwnerComponent().getHelper().getNextUIState(1).layout;
			}
			this.oRouter.navTo(target, navObj);
		},
		generateFilter: function (sValueToFilter, aFilterValues, sOperator) {
			sOperator = sOperator || sap.ui.model.FilterOperator.EQ;
			var aFilterArray = aFilterValues.map(function (sFilterValue) {
				return new sap.ui.model.Filter(sValueToFilter, sOperator, sFilterValue);
			});
			return aFilterArray;
		},
		settingUluFdluValues: function () {
			// var userRole = this.AppModel.getProperty("/userRole");
			var primaryAssigment = this.AppModel.getProperty("/primaryAssigment");
			// var otherAssignments = this.AppModel.getProperty("/otherAssignments");
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/uluPrimary", primaryAssigment.ULU_T);
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/fdluPrimary", primaryAssigment.FDLU_T);
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/uluPrimaryCode", primaryAssigment.ULU_C);
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/fdluPrimaryCode", primaryAssigment.FDLU_C);
		},
		handleFilter: function () {
			var that = this;
			var sKey = this.getView().byId("itb1").getSelectedKey();
			var aFilters = this._mFilters[sKey];
			var oPayload = {
				"STAFF_NUSNET_ID": this.AppModel.getProperty("/loggedInUserInfo/userName"),
				"REQUEST_STATUS": []
			};
			for (var y = 0; y < aFilters.length; y++) {
				var obj = {};
				obj.REQUEST_STATUS = aFilters[y].oValue1;
				oPayload.REQUEST_STATUS.push(obj);
				//	oPayload.STAFF_NUSNET_ID = "CHELUK";
			}
			Services.fetchFilterData(this, oPayload, function (oResponse) {
				that.AppModel.setProperty("/filterLookupData", oResponse);

			});

		},
		showBusyIndicator: function (milliseconds) {
			var delay = milliseconds || 0;
			sap.ui.core.BusyIndicator.show(delay);
		},

		hideBusyIndicator: function () {
			sap.ui.core.BusyIndicator.hide();
		},

		oShowBusyIcon: function () {
			this.oBusyDialog = new sap.m.BusyDialog();
			this.oBusyDialog.open();
		},

		oHideBusyIcon: function () {
			this.oBusyDialog.close();
		},

		changeVState: function (oEvent) {
			oEvent.getSource().setValueState("None");
		},
		/*
		 * Display Message in different Sections
		 */
		showMessagePopOver: function (messageElement) {
			messageElement = JSON.parse(JSON.stringify(messageElement));
			var validationResults = [];
			messageElement = (messageElement instanceof Array) ? messageElement : [messageElement];
			for (var i = 0; i < messageElement.length; i++) {
				validationResults.push(messageElement[i]);
			}

			this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", validationResults);
			this.onPressErrorMessages();
			// var showButton = this.getUIControl("cwsErrorMessagesId");
			// showButton.firePress();
		},

		/*
		 * Close Message PopOver
		 */
		closeMessagePopOver: function () {
			//Initialize Message PopOver for the first time
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", []);
			// var messageModel = this.modelAssignment("MessagePopOver");
			// if (!Formatter.validateDataInModels(messageModel)) {
			// 	messageModel.setData(this.getOwnerComponent().getModel().getProperty("/messagedata"));
			// }
			// var data = messageModel.getData();
			// data = (data.length > 0) ? [data[0]] : [];
			// messageModel.setData(data);
		},

		/**
		 * Handle Navigation
		 */
		handleNav: function (target) {
			var navCon = this.getUIControl("claimNav");
			if (target) {
				navCon.to(this.getUIControl(target), "slide");
			}
		},
		/**
		 * Model Assignment Function
		 */
		modelAssignment: function (modelName, objAssign) {
			var view = this.getView();
			var model = view.getModel(modelName);
			if (!model) {
				if (objAssign) {
					model = new JSONModel(objAssign);
				} else {
					model = new JSONModel();
				}
				view.setModel(model, modelName);
			}
			return model;
		},
		/**
		 * Get Employee Data
		 */
		getEmployeeData: function (employeeId, userList) {
			var employeeData = {};
			for (var i = 0; i < userList.length; i++) {
				if (employeeId === userList[i].userId) {
					employeeData = userList[i];
					break;
				}
			}
			return employeeData;
		},
		/**
		 * Parse Object
		 */
		parseJsonData: function (data) {
			if (data) {
				data = JSON.parse(JSON.stringify(data));
			}
			return data;
		},
		//Util Operation to Validate Date in the Appn
		checkDate: function (oEvent, srcMsgStrip, fragmentId) {
			srcMsgStrip = (srcMsgStrip) ? srcMsgStrip : (this.selectedIconTab === "Contract") ? "contractMsgStrip" : (this.selectedIconTab ===
				"Terminate") ? "terminateMsgStrip" : (this.selectedIconTab === "Ship Change") ? "shipMsgStrip" : "recruitMsgStrip";
			this.closeMessageStrip(srcMsgStrip);
			if (!(Formatter.validateEnteredDate(oEvent.getParameter("id"), oEvent.getParameter("valid")))) {
				this.showMessageStrip(srcMsgStrip, "Please select current or future date", "E", fragmentId);
			}
		},
		_fnClearAppModel: function () {
			Utility._fnAppModelSetProperty(this, "/attachmentList", []);
			Utility._fnAppModelSetProperty(this, "/showSearchField", false);
			Utility._fnAppModelSetProperty(this, "/rejectionRemarks", "");
			Utility._fnAppModelSetProperty(this, "/postRemarks", "");
			Utility._fnAppModelSetProperty(this, "/requiredUiControl", {
				"ClaimTypeDialog": {
					"claimType": true,
					"selectMonth": true,
					"staffId": false,
					"ulu": true,
					"fdlu": true,
					"claimRequestType": false
				},
				"ClaimDetailView": {
					"startTime": false,
					"endTime": false,
					"hoursUnit": false,
					"rateType": false,
					"rateAmount": false,
					"isDiscrepancy": false,
					"amountDiscrepancy": false,
					"totalAmount": false,
					"wbs": false,
					"remarks": false
				}
			});
			Utility._fnAppModelSetProperty(this, "/isClaimLocked", false);
			Utility._fnAppModelSetProperty(this, "/isClaimLockedMessage", true);
			Utility._fnAppModelSetProperty(this, "/disclaimerConfirmChecked", false);
			//			Utility._fnAppModelSetProperty(this, "/claimAuthorizations", []);
			Utility._fnAppModelSetProperty(this, "/sClaimaintListUluFdlu", "");
			Utility._fnAppModelSetProperty(this, "/iconTabBarSelectedKey", "Draft");
			Utility._fnAppModelSetProperty(this, "/showSaveButton", false);
			Utility._fnAppModelSetProperty(this, "/showSubmitButton", false);
			Utility._fnAppModelSetProperty(this, "/showWithdrawButton", false);
			Utility._fnAppModelSetProperty(this, "/showRetractButton", false);
			Utility._fnAppModelSetProperty(this, "/showCheckButton", false);
			Utility._fnAppModelSetProperty(this, "/showRejectButton", false);
			Utility._fnAppModelSetProperty(this, "/showVerifyButton", false);
			Utility._fnAppModelSetProperty(this, "/showApproveButton", false);
			Utility._fnAppModelSetProperty(this, "/showAdditonalApprover2", false);
			Utility._fnAppModelSetProperty(this, "/showAdditionalApproverLink", true);
			Utility._fnAppModelSetProperty(this, "/showRemoveAdditionalApproverLink", false);
			Utility._fnAppModelSetProperty(this, "/exitFullScreen", true);
			Utility._fnAppModelSetProperty(this, "/closeColumn", true);
			Utility._fnAppModelSetProperty(this, "/isFlpBackButtonPressed", "");
			Utility._fnAppModelSetProperty(this, "/processFlowRequestID", "");
			Utility._fnAppModelSetProperty(this, "/processNode", {
				"nodes": [],
				"lanes": []
			});
			Utility._fnAppModelSetProperty(this, "/errorMessage", []);
			Utility._fnAppModelSetProperty(this, "/errorMessages", {
				"valueState": {
					"ClaimTypeDialog": {
						//"claimTypeDialogStaffId" : false
						// "proceedButton" : false,
						// "massuploadButton" : false
					},
					"ClaimDetailView": {
						"wbs": false
							// "Date" : true,
							// "StartDate" : false,
							// "EndDate" : false,
							// "SelectDates" : false
					},
					"SelectPlanningDateFromCalendar": {
						"wbs": false
					}
				},
				"valueStateText": {
					"ClaimTypeDialog": {
						//"claimTypeDialogStaffId" : false
						// "proceedButton" : false,
						// "massuploadButton" : false
					},
					"ClaimDetailView": {
						// "Date" : true,
						// "StartDate" : false,
						// "EndDate" : false,
						// "SelectDates" : false
						"wbs": false
					},
					"SelectPlanningDateFromCalendar": {
						"wbs": false
					}
				}
			});
			Utility._fnAppModelSetProperty(this, "/enable", {
				"ClaimTypeDialog": {

				},
				"ClaimDetailView": {
					"ROW_ACTIONS": true,
					"ROW_ADD": true,
					"ROW_DELETE": true,
					"CLAIM_START_DATE": true,
					"CLAIM_END_DATE": true,
					"CLAIM_DAY_TYPE": true,
					"START_TIME": true,
					"END_TIME": true,
					"HOURS_UNIT": true,
					"RATE_TYPE": true,
					"RATE_TYPE_AMOUNT": true,
					"IS_DISCREPENCY": true,
					"DISC_RATETYPE_AMOUNT": true,
					"WBS": true,
					"REMARKS": true,
					"VERIFIER_SRCH_HELP": false,
					"ADD_1_SRCH_HELP": false,
					"ADD_2_SRCH_HELP": false,
					"ATTACHMENT_UPLOAD": false,
					"HEADER_REMARKS": true
				}
			});
			Utility._fnAppModelSetProperty(this, "/visibility", {
				"ClaimTypeDialog": {
					"claimTypeDialogStaffId": false
						// "proceedButton" : false,
						// "massuploadButton" : false
				},
				"ClaimDetailView": {
					"Date": true,
					"StartDate": false,
					"EndDate": false,
					"StartTime": true,
					"EndTime": true,
					"SelectDates": false,
					"UluFdluSelection": false
				}
			});

		},
		/**
		 * Confirmation to submit
		 */
		confirmOnAction: function (message, messageState, submissionCallBack) {
			var dialog = new sap.m.Dialog({
				title: "Confirmation",
				state: (messageState === "I") ? "Information" : "Warning",
				type: "Message",
				content: new sap.m.Text({
					text: message
				}),
				beginButton: new sap.m.Button({
					text: "Yes",
					press: function () {
						dialog.close();
						submissionCallBack();
					}
				}),
				endButton: new sap.m.Button({
					text: 'No',
					press: function () {
						dialog.close();
					}
				}),
				afterClose: function () {
					dialog.destroy();
				}
			});
			dialog.open();
		},
		/**
		 * Confirmation to submit
		 */
		confirmOnActionSubmit: function (message, messageState, submissionCallBack) {
			var dialogContent = [];
			// Add your FormattedText message
			dialogContent.push(
				new sap.m.FormattedText({
					htmlText: message
				})
			);

			var weekendCheck = Services.validateForWeekend(this);

			if (weekendCheck && weekendCheck.showMessage && weekendCheck.message) {
				// Add vertical space using an HBox with fixed height
				dialogContent.push(
					new sap.m.HBox({
						height: "20px", // Or any height you prefer
						items: [] // No items, pure spacing
					})
				);

				dialogContent.push(
					new sap.m.MessageStrip({
						text: weekendCheck.message,
						type: "Warning",
						showIcon: true,
						showCloseButton: false
					})
				);
			}
			
			var dialog = new sap.m.Dialog({
				title: "Confirmation",
				state: (messageState === "I") ? "Information" : "Warning",
				type: "Message",
				content: dialogContent,
				beginButton: new sap.m.Button({
					text: "Yes",
					press: function () {
						dialog.close();
						submissionCallBack();
					}
				}),
				endButton: new sap.m.Button({
					text: 'No',
					press: function () {
						dialog.close();
					}
				}),
				afterClose: function () {
					dialog.destroy();
				}
			});
			dialog.open();
		},

		/**
		 * Confirmation to Close
		 */
		confirmOnActionClose: function (message, messageState, submissionCallBack, savePaymentCallBack) {
			var dialog = new sap.m.Dialog({
				title: "Confirmation",
				state: (messageState === "I") ? "Information" : "Warning",
				type: "Message",
				content: new sap.m.Text({
					text: message
				}),
				buttons: [new sap.m.Button({
					text: "Yes",
					press: function () {
						dialog.close();
						submissionCallBack();
					}
				}), new sap.m.Button({
					text: 'No',
					press: function () {
						dialog.close();
						savePaymentCallBack();
					}
				}), new sap.m.Button({
					icon: "sap-icon://decline",
					press: function () {
						dialog.close();
					}
				})],
				afterClose: function () {
					dialog.destroy();
				}
			});
			dialog.open();
		},
		/*
		 * Show Message Strip
		 */
		showMessageStrip: function (stripId, message, mType, fragmentId) {
			var mStrip = this.getUIControl(stripId, fragmentId);
			mStrip.setText(message);
			mStrip.setType((mType === "E") ? "Error" : "None");
			mStrip.setVisible(true);
		},
		/**
		 * Show Message List in a Dialog 
		 */
		showMassUploadErrorDialog: function (errorMessageList) {
			if (this.errorDialog) {
				this.errorDialog.destroy(true);
			}
			this.errorDialog = sap.ui.xmlfragment(
				"com.stengglink.billingrequest.view.fragments.display.MassUploadErrorDialog", this);
			this.getView().addDependent(this.errorDialog);
			this.modelAssignment("ErrorMessageModel").setData(errorMessageList);
			// this.errorDialog.setModel(new JSONModel({
			// 	"errorList": errorMessageList
			// }));
			this.errorDialog.open();
		},
		closeMassErrorDialog: function () {
			if (this.errorDialog) {
				this.errorDialog.destroy(true);
			}
		},
		/**
		 * Show Mass Upload Confirmation 
		 */
		showAcknowledgementDialog: function (ackData) {
			if (this.ackDialog) {
				this.ackDialog.destroy(true);
			}
			this.ackDialog = sap.ui.xmlfragment("com.stengglink.billingrequest.view.fragments.display.AcknowledgementDialog", this);
			this.getView().addDependent(this.ackDialog);
			this.ackDialog.setModel(new JSONModel(ackData));
			this.ackDialog.open();
		},
		/**
		 * Close Mass upload Confirmation Dialog
		 */
		closeAcknowledgementDialog: function () {
			if (this.ackDialog) {
				this.ackDialog.destroy(true);
			}
		},
		/**
		 * Close Message Strip
		 */
		closeMessageStrip: function (stripIds, fragmentId) {
			stripIds = (stripIds.indexOf(",") > -1) ? stripIds.split(",") : [stripIds];
			var control;
			var that = this;
			jQuery.sap.each(stripIds, function (s) {
				control = that.getUIControl(stripIds[s], fragmentId);
				if (control) {
					control.setVisible(false);
				}
			});
		},
		/*
		 * Set Busy Indicators
		 */
		loadBusyIndicator: function (content, isBusy) {
			var pageContent = this.getView().byId(content);
			pageContent = (pageContent) ? pageContent : sap.ui.getCore().byId(content);
			pageContent.setBusy(isBusy);
		},
		/**
		 * Fetch control
		 */
		getUIControl: function (id, fragmentId) {
			var view = this.getView();
			var control = (fragmentId) ? Fragment.byId(fragmentId, id) : (view.byId(id)) ? view.byId(id) : sap.ui.getCore().byId(id);
			return control;
		},
		formatAmount: function (val) {
			return Formatter.formatRequestAmount(val);
			// if (val) {
			// 	val = Number(val);
			// 	val = val.toFixed(2);
			// 	return val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
			// } else {
			// 	return 0.00;
			// }
		},
		formatAmn: function (oEvent) {
			var oNumber = oEvent.getSource().getValue();

			if (oNumber) {
				oNumber = parseFloat(oNumber).toFixed(2);
				oEvent.getSource().setValue(oNumber);
			} else {
				oEvent.getSource().setValue(0);
			}
			this.AppModel.setProperty(oEvent.getSource().getBindingContext("AppModel").getPath() + "/DURATION", oNumber);

		},

		/**
		 * Lookup Value Help
		 */
		lookupValueHelp: function (oEvent) {
			var src = oEvent.getSource();
			var bindingControl = oEvent.getSource().getBindingInfo("value").parts[0].path;
			var urlPath = src.getUrlAttr();
			var sServiceUrl = Config.dbOperations.metadataClaims + urlPath;

			var bindingPath = (oEvent.getSource().getBindingContext("AppModel")) ? oEvent.getSource().getBindingContext("AppModel").getPath() :
				"";

			src.setUrlPath(sServiceUrl);
			var modelData = null;

			sServiceUrl = this.manageServiceUrlToInvoke(bindingPath, bindingControl, sServiceUrl);
			// // Manage Selection for Faculty and Department
			// var selectedFaculty = this.AppModel.getProperty("/cwsRequest/createCWSRequest/FACULTY_C");
			// if (bindingControl === "/cwsRequest/createCWSRequest/DEPT_T" && selectedFaculty) {
			// 	sServiceUrl += "&$filter=ULU_C eq '" + selectedFaculty + "'";
			// }

			// // Manage Selection for Staff Assistance ULU and FDLU
			// var staffSelectedUlu = this.AppModel.getProperty(bindingPath + "/STAFF_ULU");
			// if (bindingControl === "STAFF_FDLU" && staffSelectedUlu) {
			// 	sServiceUrl += "&$filter=ULU_C eq '" + staffSelectedUlu + "'";
			// }

			var isAsync = Boolean(bindingControl === "/cwsRequest/createCWSRequest/FULL_NM");
			src.setUrlPath(sServiceUrl);
			var oHeaders = Formatter._amendHeaderToken(this);
			src.openValueHelp(oEvent, null, isAsync, modelData, true, oHeaders, function (selectedObj) {
				this.setValuesFromLookup(bindingControl, bindingPath, selectedObj);
			}.bind(this));
		},
		manageServiceUrlToInvoke: function (bindingPath, bindingControl, sServiceUrl) {
			// Manage Selection for Faculty and Department
			var selectedFaculty = this.AppModel.getProperty("/cwsRequest/createCWSRequest/FACULTY_C");
			if (bindingControl === "/cwsRequest/createCWSRequest/DEPT_T" && selectedFaculty) {
				sServiceUrl += "&$filter=ULU_C eq '" + selectedFaculty + "'";
			}

			// Manage Selection for Staff Assistance ULU and FDLU
			var staffSelectedUlu = this.AppModel.getProperty(bindingPath + "/STAFF_ULU");
			if (bindingControl === "STAFF_FDLU_T" && staffSelectedUlu) {
				sServiceUrl += "&$filter=ULU_C eq '" + staffSelectedUlu + "'";
			}

			// Manage Selection for Staff by Department Admin
			if (bindingControl === "/cwsRequest/createCWSRequest/FULL_NM") {
				var appMatrixAuth = this.AppModel.getProperty("/appMatrixAuth");
				var appMatrixUrl = "";
				jQuery.sap.each(appMatrixAuth, function (i, appElement) {
					if (appElement.STAFF_USER_GRP === this.getI18n("CwsRequest.User.DeptAdminAlias")) {
						appMatrixUrl += (!appMatrixUrl) ? "&$filter=" : "";
						var key = appMatrixAuth.length === i + 1 ? "" : " or ";
						appMatrixUrl += "ULU_C eq '" + appElement.ULU_C + "' and FDLU_C eq '" + appElement.FDLU_C + "'" + key;
					}
				}.bind(this));

				var lastOrIndex = appMatrixUrl.lastIndexOf("or");
				if (lastOrIndex !== -1) {
					appMatrixUrl = appMatrixUrl.substring(0, lastOrIndex);
				}
				sServiceUrl += appMatrixUrl;
			}
			return sServiceUrl;
		},

		onValueHelpRequest: function () {
			this.AppModel.setProperty("/staffList", []);
			var oView = this.getView();
			if (!this._oDialogAddStaff) {
				this._oDialogAddStaff = Fragment.load({
					id: oView.getId(),
					name: "nus.edu.sg.cwsnedapwrequest.view.fragments.StaffValueHelpDialog",
					controller: this
				}).then(function (oDialog) {
					oView.addDependent(oDialog);
					return oDialog;
				});
			}
			this._oDialogAddStaff.then(function (oDialog) {
				oDialog.open();
			});
		},

		handleConfirmStaff: function (oEvent) {
			var aContexts = oEvent.getParameter("selectedContexts");
			if (aContexts && aContexts.length) {
				for (var i = 0; i < aContexts.length; i++) {
					var sPath = aContexts[i].getPath();
					var selectedObj = this.AppModel.getProperty(sPath);
					selectedObj.STF_NUMBER = selectedObj.STF_NUMBER.replace("(" + selectedObj.NUSNET_ID + ")", "").trim();
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/STAFF_ID", selectedObj.STF_NUMBER);
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/FULL_NM", selectedObj.FULL_NM);
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/STAFF_NUSNET_ID", selectedObj.NUSNET_ID);
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/CONCURRENT_STAFF_ID", selectedObj.SF_STF_NUMBER);
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/START_DATE", null);
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/END_DATE", null);
				}
			}
		},

		/**
		 * @param oEvent
		 * Search Staff Function in the Lookup
		 * 
		 * Enhancement added for allowing Retired (R) and Reported No Show (RNS) Employee Status
		 * staff for OPWN submission as on 28 May, 2024
		 * Also performed some clean up on Filter and FilterOperator usage. Directly using the reference
		 */
		handleSearchStaffs: function (oEvent) {
			this.showBusyIndicator();
			var oDataModel = this.getOwnerComponent().getModel("CwsSrvModel");
			var sValue = oEvent.getParameter("value").toString();
			var filterStaffId = new Filter("SF_STF_NUMBER", FilterOperator.EQ, sValue);
			var filterEXT = new Filter("IS_EXTERNAL", FilterOperator.EQ, 0);

			var filterEmpl = new Filter({
				filters: [new Filter("EMPL_STS_C", FilterOperator.EQ, "A"),
					new Filter("EMPL_STS_C", FilterOperator.EQ, "U"),
					new Filter("EMPL_STS_C", FilterOperator.EQ, "P"),
					new Filter("EMPL_STS_C", FilterOperator.EQ, "T"),
					new Filter("EMPL_STS_C", FilterOperator.EQ, "R"),
					new Filter("EMPL_STS_C", FilterOperator.EQ, "RNS")
				],
				and: false
			})

			var oRole = this.AppModel.getProperty("/userRole");

			var oLogData = this.AppModel.getProperty("/staffInfo");
			var isValidate = true,
				aFilters,
				andFilter = [],
				dynamicFilters = [];
			var oMatrix = this._fnduplicateFilter(oLogData.inboxApproverMatrix);

			for (var i = 0; i < oMatrix.length; i++) {
				aFilters = [];
				if (oMatrix[i].ULU_C !== "ALL" && oMatrix[i].STAFF_USER_GRP === oRole) {
					aFilters.push(new Filter("ULU_C", FilterOperator.EQ, oMatrix[i].ULU_C)); //testing ULU	
				}
				if (oMatrix[i].FDLU_C !== "ALL" && oMatrix[i].STAFF_USER_GRP === oRole) {
					aFilters.push(new Filter("FDLU_C", FilterOperator.EQ, oMatrix[i].FDLU_C)); //testing FDLU	
				}

				if (oMatrix[i].FDLU_C === "ALL" && oMatrix[i].ULU_C === "ALL" &&
					oMatrix[i].STAFF_USER_GRP === oRole) {
					isValidate = false;
				}

				if (aFilters.length > 0)
					dynamicFilters.push(new sap.ui.model.Filter(aFilters, true));
			}
			var oULUFDLU = new Filter(dynamicFilters, false);
			if (dynamicFilters.length > 0 && isValidate) {
				andFilter.push(new sap.ui.model.Filter([oULUFDLU, filterStaffId, filterEXT, filterEmpl], true));
			} else {
				andFilter.push(new sap.ui.model.Filter([filterStaffId, filterEXT, filterEmpl], true));
			}

			if (!sValue) {
				this.AppModel.setProperty("/staffList", []);
				this.hideBusyIndicator();
			} else {
				oDataModel.read("/UserLookups", {
					urlParameters: {
						"$select": "NUSNET_ID,FULL_NM,STF_NUMBER,SF_STF_NUMBER"
					},
					filters: [andFilter],
					success: function (oData) {
						if (oData.results.length) {
							this.AppModel.setProperty("/staffList", oData.results);
						} else {
							this.AppModel.setProperty("/staffList", []);
						}
						this.hideBusyIndicator();
					}.bind(this),
					error: function (oError) {
						this.hideBusyIndicator();
					}.bind(this)
				});
			}
		},

		_fnduplicateFilter: function (jsonData) {
			var uniqueObjects = [];

			var sObjects = new Set();
			jsonData.forEach(obj => {
				var key = obj.ULU_C + obj.FDLU_C + obj.STAFF_USER_GRP;
				if (!sObjects.has(key)) {
					sObjects.add(key);
					uniqueObjects.push(obj);
				}
			});
			return uniqueObjects;
		},

		onNavDashBoard: function () {
			var oCrossAppNavigator = sap.ushell.Container.getService("CrossApplicationNavigation");
			var hash = (oCrossAppNavigator && oCrossAppNavigator.hrefForExternal({
				target: {
					semanticObject: "cwdashboard",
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

		showDialogWithTimer: function () {
			var remainingTime = 10;
			var that = this;
			var oDialog = new sap.m.Dialog({
				title: "Warning",
				type: sap.m.DialogType.Message,
				state: "Warning",
				content: [
					new sap.m.Text({
						text: "An Interim issue has occurred, the screen will be navigated to main page in " + remainingTime + " seconds"
					})
				],
				beginButton: new sap.m.Button({
					text: "OK",
					type: "Emphasized",
					press: function () {
						oDialog.close();
						that.onNavDashBoard();
					}
				})
			});
			oDialog.open();

			// Update the remaining time every second
			var timer = setInterval(function () {
				remainingTime--;
				oDialog.getContent()[0].setText("An Interim issue has occurred, the screen will be navigated to main page in " +
					remainingTime +
					" seconds");
				if (remainingTime <= 0) {
					clearInterval(timer);
					oDialog.close();
					that.onNavDashBoard();
				}
			}, 1000);
		},

		/**
		 * Set Values From Lookup
		 */
		setValuesFromLookup: function (bindingControl, bindingPath, selectedObj) {
			var appModel = this.AppModel;
			switch (bindingControl) {
			case "/cwsRequest/createCWSRequest/FACULTY_T":
				appModel.setProperty("/cwsRequest/createCWSRequest/FACULTY_C", selectedObj.ULU_C);
				appModel.setProperty("/cwsRequest/createCWSRequest/FACULTY_T", selectedObj.ULU_T);
				appModel.setProperty("/cwsRequest/createCWSRequest/DEPT_C", "");
				appModel.setProperty("/cwsRequest/createCWSRequest/DEPT_T", "");
				appModel.setProperty("/isFdluEnabled", true);
				break;
			case "/cwsRequest/createCWSRequest/DEPT_T":
				appModel.setProperty("/cwsRequest/createCWSRequest/DEPT_C", selectedObj.FDLU_C);
				appModel.setProperty("/cwsRequest/createCWSRequest/DEPT_T", selectedObj.FDLU_T);
				break;
			case "CURRENCY":
				appModel.setProperty(bindingPath + "/BIZ_EXP_CRNCY", selectedObj.CONFIG_KEY);

				var aNonDecimalCurrencies = this.AppModel.getProperty("/aNonDecimalCurrencies");
				appModel.setProperty(bindingPath + "/AMOUNT", 0);
				appModel.setProperty(bindingPath + "/BIZ_EXP_AMT", 0);
				appModel.setProperty(bindingPath + "/TOTAL_AMOUNT", 0);
				appModel.setProperty(bindingPath + "/LEVY_AMOUNT", 0);
				break;
			case "BIZ_EXP_CRNCY":
				appModel.setProperty(bindingPath + "/CURRENCY", selectedObj.CONFIG_KEY);
				break;
			case "STAFF_ULU_T":
				appModel.setProperty(bindingPath + "/STAFF_ULU", selectedObj.ULU_C);
				appModel.setProperty(bindingPath + "/STAFF_ULU_T", selectedObj.ULU_T);
				appModel.setProperty(bindingPath + "/STAFF_FDLU", "");
				appModel.setProperty(bindingPath + "/STAFF_FDLU_T", "");
				appModel.setProperty(bindingPath + "/isFdluEnabled", true);
				break;
			case "STAFF_FDLU_T":
				appModel.setProperty(bindingPath + "/STAFF_FDLU", selectedObj.FDLU_C);
				appModel.setProperty(bindingPath + "/STAFF_FDLU_T", selectedObj.FDLU_T);
				break;
			case "/cwsRequest/createCWSRequest/FULL_NM":
				selectedObj.STF_NUMBER = selectedObj.STF_NUMBER.replace("(" + selectedObj.NUSNET_ID + ")", "").trim();
				appModel.setProperty("/cwsRequest/createCWSRequest/STAFF_ID", selectedObj.STF_NUMBER);
				appModel.setProperty("/cwsRequest/createCWSRequest/FULL_NM", selectedObj.FULL_NM);
				appModel.setProperty("/cwsRequest/createCWSRequest/STAFF_NUSNET_ID", selectedObj.NUSNET_ID);
				break;
			default:
				break;
			}
		},

		handleErrorDialog: function (e) {
			var oMessage;
			try {
				var oMsg = JSON.parse(e).message;
				var startIndex = oMsg.indexOf('{');
				if (startIndex >= 0) { //Check oMsg is json object.
					var endIndex = oMsg.lastIndexOf('}') + 1;
					var jsonStr = oMsg.slice(startIndex, endIndex);
					var ojson = JSON.parse(jsonStr);
					oMessage = ojson.error;
				} else {
					if (oMsg) {
						oMessage = oMsg;
					} else {
						oMessage = "Error Occurred";
					}
				}
			} catch (er) {
				try {
					var json = JSON.parse(response.responseText);
					oMessage = JSON.parse(json.message);
				} catch (er) {
					oMessage = "Error Occurred";
				}
			}
			MessageBox.error(oMessage);
		},

		// Deletion for request

		onPressDeleteDraft: function (oEvent) {
			var reqUniqueId;
			if (oEvent === "D") {
				var reqUniqueId = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQ_UNIQUE_ID");
			} else {
				var sPath = oEvent.getSource().getBindingContext("CwsSrvModel").getPath();
				reqUniqueId = oEvent.getSource().getModel("CwsSrvModel").getProperty(sPath + "/REQ_UNIQUE_ID");
			}
			MessageBox.confirm(
				"Please confirm to delete ?", {
					icon: "sap-icon://question-mark",
					title: "Confirmation",
					actions: [sap.m.MessageBox.Action.DELETE, sap.m.MessageBox.Action.CANCEL],
					emphasizedAction: MessageBox.Action.DELETE,
					onClose: function (oAction) {
						if (oAction === sap.m.MessageBox.Action.DELETE) {
							var aParameter = {
								"inputList": []
							};

							aParameter.inputList.push({
								"DRAFT_ID": reqUniqueId
							});
							Services._loadDataUsingJsonModel(this, Config.dbOperations.deleteReqUrl, aParameter, "POST", function (oData) {
								if (!oData.getSource().getData().error) {
									if (oEvent !== "D") {
										MessageBox.success("Request has been deleted successfully.");
									} else {
										Utility._fnSuccessDialog(this, oData.getSource().getData().message, function () {
											this._fnClearLocal();
											this.oRouter.navTo("master", {
												layout: "OneColumn"
											}, true);
										}.bind(this));
									}
									this._fnReadAfterMetadataLoaded(this.getOwnerComponent().getModel("CwsSrvModel"));
								} else {
									MessageBox.error(oData.getSource().getData().message);
								}
							}.bind(this));
						}
					}.bind(this)
				}
			);
		},
		/**
		 * Validate user role
		 */
		validateUserRole: function (sValidateScenario) {
			return new Promise(function (resolve, reject) {
				var sUserRole = this.AppModel.getProperty("/userRole"),
					sPath = Config.dbOperations.userWorkFlow,
					oLoginuser = this.AppModel.getProperty("/loggedInUserStfNumber"),
					sStaffid = this.AppModel.getProperty("/cwsRequest/createCWSRequest/STAFF_ID"),
					oParameter = {};

				this.AppModel.setProperty("/isAutoApproval", false);
				$.each(this.AppModel.getProperty("/staffInfo/approverMatrix"), function (idx, obj) {
					if (obj.STAFF_USER_GRP === this.getI18n("CwsRequest.AutoApproval") && (obj.PROCESS_CODE === "201" || obj.PROCESS_CODE ===
							"202")) {
						this.AppModel.setProperty("/isAutoApproval", true);
					}
					if (!sUserRole && obj.STAFF_USER_GRP === this.getI18n("CwsRequest.DepAdmin")) {
						sUserRole = this.getI18n("CwsRequest.DepAdmin");
					} else if (obj.STAFF_USER_GRP === this.getI18n("CwsRequest.OHRSS")) {
						sUserRole = this.getI18n("CwsRequest.OHRSS");
					}
				}.bind(this));
				// if (sUserRole === this.getI18n("CwsRequest.OHRSS") && sStaffid === oLoginuser) {
				// 	this.showMessageStrip("cwsRequestDialogMStripId",
				// 		"Self submission of Request is not possible for OHRSS.", "E",
				// 		"NewRequestTypeSelectionDialog");
				// 	reject();
				// } else 
				if (sUserRole === this.getI18n("CwsRequest.OHRSS") && !sStaffid) {
					this.showMessageStrip("cwsRequestDialogMStripId",
						"Staff ID is mandatory for OHRSS to create a request", "E",
						"NewRequestTypeSelectionDialog");
					reject();
				}
				if (sStaffid === oLoginuser && sUserRole === this.getI18n("CwsRequest.OHRSS") && this.AppModel.getProperty("/isAutoApproval")) {
					this.showMessageStrip("cwsRequestDialogMStripId",
						this.getI18n("CwsRequest.AutoApproval.Validation"), "E",
						"NewRequestTypeSelectionDialog");
					reject();
				}
				sStaffid = sStaffid ? sStaffid : oLoginuser;
				oParameter = {
					"role": sUserRole,
					"isAutoApproval": this.AppModel.getProperty("/isAutoApproval"), //true, // this.AppModel.getProperty("/isAutoApproval"),
					"staffId": sStaffid //"77396" //sStaffid
				};
				var oDataModel = this.getOwnerComponent().getModel("CwsSrvModel");
				Services._loadDataUsingJsonModel(this, sPath, oParameter, "GET", function (oData) {
					resolve(oData);
				}.bind(this));
			}.bind(this));
		},
		setUserValidationMsg: function (sValidateScenario, aData) {
			this.AppModel.setProperty("/CwRequestIsBreached", "");
			if (aData.length > 0) {
				var oValidateUserRoleData = aData[0].getSource().getData();
				if (oValidateUserRoleData.isError || oValidateUserRoleData.statusCode === "E") {
					this.getView().setBusy(false);
					this._displayUserValidateMsg(sValidateScenario, oValidateUserRoleData);
				} else {
					this.AppModel.setProperty("/CwRequestIsBreached", oValidateUserRoleData.isBreached === true ? oValidateUserRoleData.message :
						"");
					this.getView().setBusy(false);
					this._processRequest(sValidateScenario);
				}
			} else {
				MessageBox.error("Error occured, not authorized to create a request");
				this.getView().setBusy(false);
			}
		},
		_displayUserValidateMsg: function (sValidateScenario, oValidateUserRoleData) {
			switch (sValidateScenario) {
			case "create":
				this.showMessageStrip("cwsRequestDialogMStripId",
					oValidateUserRoleData.message, "E",
					"NewRequestTypeSelectionDialog");
				break;
			default:
			}
		},
		_processRequest: function (sValidateScenario) {
			switch (sValidateScenario) {
			case "create":
				this._proceedToCreateRequest();
				break;
			default:
			}
		},
		_fnClearLocal: function () {
			var myValue = localStorage.getItem("New_DraftID");
			if (myValue) {
				localStorage.removeItem("New_DraftID");
				localStorage.clear();
			}
		}

	});
}, true);