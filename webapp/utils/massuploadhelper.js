sap.ui.define([
	"sap/m/MessageBox",
	"sap/ui/model/Filter",
	"sap/ui/model/FilterOperator",
	"sap/ui/model/FilterType",
	"sap/ui/core/Fragment",
	"sap/ui/model/Sorter",
	"sap/ui/model/json/JSONModel",
	"./services",
	"./utility",
	"./configuration",
	"./dataformatter",
	"sap/ui/export/library"
], function (MessageBox, Filter, FilterOperator, FilterType, Fragment, Sorter, JSONModel, Services, Utility, Config, Formatter,
	exportLibrary) {
	"use strict";

	var EdmType = exportLibrary.EdmType;

	return {
		/**
		 * On Press Mass Upload Template
		 */ 
		_onPressMassUploadTemplate: function (component) {

			try {
				component.showBusyIndicator();
				component.AppModel.setProperty("/cwsRequest/createCWSRequest/massUploadResponseDisplay", []);
				component.AppModel.setProperty("/cwsRequest/createCWSRequest/massUploadRequestPayload", []);
				var fileUploader = component.getUIControl("massClaimsUploadId", "NewRequestTypeSelectionDialog");
				var file = fileUploader.oFileUpload.files[0];
				var requestType = component.AppModel.getProperty("/cwsRequest/Request_key");
				var claimType = component.AppModel.getProperty("/cwsRequest/createCWSRequest/TYPE");
				var noOfHeaderRows = component.AppModel.getProperty("/cwsRequest/createCWSRequest/noOfHeaderRows");
				if (!noOfHeaderRows) {
					MessageBox.error("Please provide header rows count.");
					return;
				} else if (!file) {
					MessageBox.error("Please upload file.");
					return;
				}

				if (isNaN(parseInt(noOfHeaderRows))) {
					noOfHeaderRows = 0;
				}
				var form = new FormData();
				form.append("excelFile", file, file.name);
				form.append("processCode", "201");
				form.append("type", "EXT");
				form.append("requestType", "");
				// form.append("period", period);
				form.append("noOfHeaderRows", noOfHeaderRows - 1);
				var oHeaders = Utility._headerToken(component);
				delete oHeaders['Content-Type'];
				var settings = {
					"url": "/rest/excelUpload/cwsRequestUpload",
					"method": "POST",
					"timeout": 0,
					"headers": oHeaders,
					"processData": false,
					"mimeType": "multipart/form-data",
					"contentType": false,
					"data": form
				};
				$.ajax(settings)
					.done(function (response) {
						try {
							component.hideBusyIndicator();
							var parseResponse = JSON.parse(response);
							component.AppModel.setProperty("/cwsRequest/createCWSRequest/massUploadResponse", parseResponse);
							component.AppModel.setProperty("/cwsRequest/createCWSRequest/massUploadResponseDisplay", parseResponse.displayPayload);
							component.AppModel.setProperty("/cwsRequest/createCWSRequest/massUploadRequestPayload", parseResponse.requestPayload);
							component.onSelectIconStatus();
							if (parseResponse.error) { //successfully upload
								//aggregate error messages for a particular claim request row				
								var aDisplayPayload = parseResponse.displayPayload;
								for (var i = 0; i < aDisplayPayload.length; i++) {
									var itemOfEachRow = aDisplayPayload[i];
									var aErrorMessages = itemOfEachRow.validationResults;
									var errorMessageOfEachRow = "";
									if (aErrorMessages) {
										for (var j = 0; j < aErrorMessages.length; j++) {
											var itemOfEachErrorMessage = aErrorMessages[j];
											if (j === 0) {
												errorMessageOfEachRow = "(".concat((j + 1), ")").concat(" ", itemOfEachErrorMessage.message);
											} else {
												errorMessageOfEachRow = errorMessageOfEachRow.concat(". (", (j + 1)).concat(") ", itemOfEachErrorMessage.message);
											}
										}
										itemOfEachRow.errorMessage = errorMessageOfEachRow;
									}
								}
							} else { //during failed
								//show the backend mass upload response in a fragment
								if (!component._oMassUploadResponse) {
									component._oMassUploadResponse = sap.ui.xmlfragment("fragMassUploadResponse",
										"nus.edu.sg.cwsnedapwrequest.view.fragments.detaillayout.MassUploadResponse", component);
									component.getView().addDependent(component._oMassUploadResponse);
									component._oMassUploadResponse.setEscapeHandler(function () {
										return;
									});
									component.AppModel.setProperty("/massUploader", true);
									component._oMassUploadResponse.open();
								}
								// close dialog
								component.closeNewRequestTypeDialog();
							}
						} catch (oError) {
							MessageBox.error("Failed to upload claim data.");
						} finally {}
					}.bind(component))
					.fail(function (response) {
						var parseResponse = JSON.parse(response.responseText);
						if (parseResponse.error) {
							MessageBox.error(parseResponse.message);
						}
					}.bind(component))
					.always(function () {
						component.hideBusyIndicator();
					}.bind(component));
			} catch (oError) {
				MessageBox.error("Data Upload Failed.");
			} finally {
				component.hideBusyIndicator();
			}

		},

		_createColumnConfig: function () {
			return [{
				label: 'S.No',
				property: 'serialNo',
				width: '5'
			}, {
				label: 'Staff ID',
				property: 'STAFF_ID',
				type: EdmType.Number,
				width: '10'
			}, {
				label: 'Start Date',
				property: 'START_DATE',
				width: '25',
				type: EdmType.Date,
				format: 'dd mmm, yyyy'
			}, {
				label: 'End Date',
				property: 'END_DATE',
				width: '25',
				type: EdmType.Date,
				format: 'dd mmm, yyyy'
			}, {
				label: 'Duration',
				property: 'DURATION_DAYS',
				width: '5'
			}, {
				label: 'Sub-Type',
				property: 'SUB_TYPE',
				width: '18'
			}, {
				label: 'Client Name',
				property: 'CLIENT_NAME',
				width: '18'
			}, {
				label: 'Location',
				property: 'LOCATION',
				width: '18'
			}, {
				label: 'During or After',
				property: 'WORK_HOURS',
				width: '18'
			}, {
				label: 'Details of Work',
				property: 'WORK_DETAILS',
				width: '40'
			}, {
				label: 'Time-Off',
				property: 'TIME_OFF_REQD',
				width: '20'
			}, {
				label: 'Usage of NUS Property',
				property: 'PROPERTY_USAGE',
				width: '30'
			}, {
				label: 'Details of Property Used',
				property: 'PROPERTY_DETAILS',
				width: '40'
			}, {
				label: 'Payment Year',
				property: 'P_YEAR',
				width: '20'
			}, {
				label: 'Remuneration Type',
				property: 'P_REMUNERATION_TYPE',
				width: '20'
			}, {
				label: 'Currency',
				property: 'P_CURRENCY',
				width: '10'
			}, {
				label: 'Amount',
				property: 'P_AMOUNT',
				width: '10'
			}, {
				label: 'Shares',
				property: 'P_SAHRES',
				width: '10'
			}, {
				label: 'Description',
				property: '',
				width: '40'
			}, {
				label: 'Business Expenses Amount',
				property: 'P_BIZ_EXP_AMT',
				width: '20'
			}, {
				label: 'Is Waiver',
				property: 'P_IS_WAIVED',
				width: '20'
			}, {
				label: 'Assistance Staff',
				property: 'A_STAFF_NAME',
				width: '30'
			}, {
				label: 'Assistance ULU',
				property: 'A_STAFF_ULU',
				width: '30'
			}, {
				label: 'Assistance FDLU',
				property: 'A_STAFF_FDLU',
				width: '30'
			}, {
				label: 'Remarks',
				property: '',
				width: '40'
			}, {
				label: 'Error',
				property: 'Error',
				width: '10'
			}];
		},
		_onMessagePopoverPress: function (oEvent, component, key) {
			var oView = component.getView();
			var oSourceControl = oEvent.getSource();
			var arrayPath = key === "E" ? "/validationResults" : "/warningValidationResults";
			var sPath = oSourceControl.getBindingContext("AppModel").getPath();
			if (!component._pMessagePopover) {
				component._pMessagePopover = sap.ui.xmlfragment("fragErrMessPopOver",
					"nus.edu.sg.cwsnedapwrequest.view.fragments.detaillayout.MassUploadMessagePopover", component);
				oView.addDependent(component._pMessagePopover);
			}
			sap.ui.core.Fragment.byId("fragErrMessPopOver", "massUploadErroPopOver").bindAggregation("items", {
				template: new sap.m.MessageItem({
					title: "{AppModel>field}",
					subtitle: "{AppModel>message}",
					description: "{AppModel>message}",
					type: "Error"
				}),
				path: "AppModel>" + sPath + arrayPath
			});
			component._pMessagePopover.openBy(oSourceControl);
		},
		_fnPostMassSubmission: function (aPayload, component) {
			var msg, serviceUrl = Config.dbOperations.massUpload;
			Services._loadDataUsingJsonModel(component, serviceUrl, aPayload, "POST", function (oData) {
				var response = oData.getSource().getData();
				if (Object.keys(response).length > 0) {
					if (response.error) {
						component.hideBusyIndicator();
						msg = (response.message) ? response.message : "Failed to create the data. \n Please try again.";
						MessageBox.error(msg);
					} else {
						// var requestIDs = response.cwResponse.map(item => item.statusCode === "S" ? item.REQUEST_ID : item.message).join(', ');
						// MessageBox.success("Request/s (" + requestIDs + ") submitted successfully.");
						var oValue = response.cwResponse.filter((item) => item.statusCode === "S");
						// if (oValue.length > 0) {
						// 	component.onPressmasscancel();
						// }
						component.AppModel.setProperty("/oSuccessData", response.cwResponse);
						
						//Update a Flag for Mass Submission in Attachment Data - Added on 3rd Oct 2024
						Services.performAttrUpdate(component);
						//Flag for Mass Submission in Attachment Data - Added on 3rd Oct 2024
						
						component.onPressmasscancel();
						component._fnHandleSubmission();
						component._fnReadAfterMetadataLoaded(component.getComponentModel("CwsSrvModel"));
					}
				} else {
					component.hideBusyIndicator();
					msg = (response.message) ? response.message : "Failed to create the data. \n Please try again.";
					MessageBox.error(msg);
				}
				component.hideBusyIndicator();
			}.bind(component));
		}
	};
	return massUploadHelper;
}, true);